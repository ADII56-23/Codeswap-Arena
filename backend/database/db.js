const { Pool } = require('pg');
const path = require('path');
const fs = require('fs');

let pool = null;
let pgliteInstance = null;
let isPGlite = false;

function isTransientConnectionError(err) {
  const code = String(err?.code || '').toUpperCase();
  const msg = String(err?.message || '').toLowerCase();
  return (
    code === 'ECONNRESET' ||
    code === 'ETIMEDOUT' ||
    code === 'EPIPE' ||
    code === '57P01' ||
    code === '57P02' ||
    code === '57P03' ||
    code === '08003' ||
    code === '08006' ||
    msg.includes('connection terminated') ||
    msg.includes('connection timeout') ||
    msg.includes('timeout expired') ||
    msg.includes('econnreset') ||
    msg.includes('etimedout') ||
    msg.includes('epipe') ||
    msg.includes('connection error') ||
    msg.includes('terminating connection due to administrator command')
  );
}

// Initialize Database Connection
async function initDb() {
  const connectionString = process.env.DATABASE_URL;

  if (connectionString && connectionString.startsWith('postgres')) {
    console.log('[Database] Connecting to PostgreSQL via pg.Pool (Neon / Remote DB)...');
    const useSsl = process.env.NODE_ENV === 'production' || connectionString.includes('neon.tech');
    const maxAttempts = 3;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      const nextPool = new Pool({
        connectionString,
        ssl: useSsl ? { rejectUnauthorized: false } : false,
        max: 10,
        idleTimeoutMillis: 10000,
        connectionTimeoutMillis: 30000,
        keepAlive: true,
        keepAliveInitialDelayMillis: 5000,
      });

      nextPool.on('error', (err) => {
        console.warn('[Database Pool Warning]:', err.message);
      });

      try {
        const client = await nextPool.connect();
        client.release();
        pool = nextPool;
        console.log('[Database] PostgreSQL connected successfully.');
        break;
      } catch (err) {
        try { await nextPool.end(); } catch (_) {}
        if (attempt < maxAttempts && isTransientConnectionError(err)) {
          console.warn(`[Database] Connection attempt ${attempt}/${maxAttempts} failed (${err.message}). Retrying Neon wake-up...`);
          await new Promise((r) => setTimeout(r, attempt * 1500));
          continue;
        }
        throw err;
      }
    }
  } else {
    console.log('[Database] DATABASE_URL not set or local. Initializing embedded PostgreSQL engine (PGlite)...');
    const { PGlite } = require('@electric-sql/pglite');
    const dataDir = path.resolve(__dirname, '../data/pglite_db');
    if (!fs.existsSync(path.dirname(dataDir))) {
      fs.mkdirSync(path.dirname(dataDir), { recursive: true });
    }
    pgliteInstance = new PGlite(dataDir);
    await pgliteInstance.waitReady;
    isPGlite = true;
    console.log(`[Database] Embedded PostgreSQL (PGlite) ready at ${dataDir}`);
  }

  // Ensure forward-compatible columns & tables exist on pre-existing databases
  try {
    await exec(`ALTER TABLE code_blocks ADD COLUMN IF NOT EXISTS problem_group_id UUID;`);
    await exec(`ALTER TABLE code_blocks ADD COLUMN IF NOT EXISTS is_archived BOOLEAN DEFAULT FALSE;`);
    await exec(`
      CREATE TABLE IF NOT EXISTS contest_code_blocks (
        id UUID PRIMARY KEY,
        event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
        code_block_id UUID NOT NULL REFERENCES code_blocks(id) ON DELETE CASCADE,
        added_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(event_id, code_block_id)
      );
      ALTER TABLE swap_assignments ALTER COLUMN modification_submission_id DROP NOT NULL;
      ALTER TABLE swap_assignments ALTER COLUMN sender_participant_id DROP NOT NULL;
      ALTER TABLE swap_assignments ADD COLUMN IF NOT EXISTS code_block_id UUID REFERENCES code_blocks(id) ON DELETE RESTRICT;
      ALTER TABLE swap_assignments ADD COLUMN IF NOT EXISTS custom_buggy_code TEXT;
      ALTER TABLE swap_assignments ADD COLUMN IF NOT EXISTS custom_error_count INT;
      ALTER TABLE swap_assignments ADD COLUMN IF NOT EXISTS is_organizer_fallback BOOLEAN DEFAULT FALSE;
      ALTER TABLE organizers ADD COLUMN IF NOT EXISTS avatar VARCHAR(64);
      ALTER TABLE students ADD COLUMN IF NOT EXISTS avatar VARCHAR(64);
    `);
    await exec(`
      CREATE TABLE IF NOT EXISTS students (
        id UUID PRIMARY KEY,
        full_name VARCHAR(255) NOT NULL,
        email VARCHAR(255) UNIQUE NOT NULL,
        password_hash VARCHAR(255) NOT NULL,
        institution VARCHAR(255),
        preferred_language VARCHAR(50) DEFAULT 'python',
        bio TEXT,
        is_active BOOLEAN DEFAULT TRUE,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
      ALTER TABLE participants ADD COLUMN IF NOT EXISTS student_id UUID REFERENCES students(id) ON DELETE SET NULL;
    `);
    await exec(`
      CREATE TABLE IF NOT EXISTS participant_game_history (
        id UUID PRIMARY KEY,
        team_id VARCHAR(50) NOT NULL,
        participant_id UUID,
        display_name VARCHAR(100),
        event_id UUID,
        event_name VARCHAR(255),
        round_id UUID NOT NULL,
        round_number INT,
        round_name VARCHAR(255),
        challenge_title VARCHAR(255),
        language VARCHAR(50),
        total_score DECIMAL(5,2),
        test_cases_passed INT DEFAULT 0,
        total_test_cases INT DEFAULT 0,
        is_fully_fixed BOOLEAN DEFAULT FALSE,
        time_taken_seconds INT DEFAULT 0,
        stage_status VARCHAR(40) DEFAULT 'bug_introduced',
        played_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(team_id, round_id)
      );
      ALTER TABLE participant_game_history DROP COLUMN IF EXISTS bug_intro_code;
      ALTER TABLE participant_game_history DROP COLUMN IF EXISTS error_count;
      ALTER TABLE participant_game_history DROP COLUMN IF EXISTS debug_code;
      ALTER TABLE participant_game_history DROP COLUMN IF EXISTS bug_explanation;
    `);
  } catch (_) {}
}

// Execute multi-statement SQL scripts (DDL / migrations)
async function exec(sql) {
  if (!pool && !pgliteInstance) {
    await initDb();
  }

  try {
    if (isPGlite) {
      await pgliteInstance.exec(sql);
    } else {
      await pool.query(sql);
    }
  } catch (err) {
    console.error('[Database Exec Error]:', err.message);
    throw err;
  }
}

// Unified query function
async function query(text, params = []) {
  if (!pool && !pgliteInstance) {
    await initDb();
  }

  try {
    if (isPGlite) {
      const res = await pgliteInstance.query(text, params);
      return {
        rows: res.rows || [],
        rowCount: res.rows ? res.rows.length : (res.affectedRows || 0),
        fields: res.fields || []
      };
    } else {
      for (let attempt = 1; attempt <= 3; attempt++) {
        try {
          return await pool.query(text, params);
        } catch (err) {
          if (attempt < 3 && isTransientConnectionError(err)) {
            console.warn(`[Database] Transient connection drop (attempt ${attempt}/3), retrying query:`, err.message);
            await new Promise((r) => setTimeout(r, attempt * 250));
            continue;
          }
          throw err;
        }
      }
    }
  } catch (err) {
    console.error('[Database Query Error]:', err.message, '\nQuery:', text.slice(0, 150), '\nParams:', params);
    throw err;
  }
}

// Transaction client helper
async function getClient() {
  if (!pool && !pgliteInstance) {
    await initDb();
  }

  if (isPGlite) {
    // PGlite transaction emulation wrapper
    await pgliteInstance.query('BEGIN');
    let inTransaction = true;

    return {
      query: async (text, params = []) => {
        const res = await pgliteInstance.query(text, params);
        return {
          rows: res.rows || [],
          rowCount: res.rows ? res.rows.length : (res.affectedRows || 0),
          fields: res.fields || []
        };
      },
      release: async () => {
        if (inTransaction) {
          try {
            await pgliteInstance.query('ROLLBACK');
          } catch (_) {}
          inTransaction = false;
        }
      },
      commit: async () => {
        await pgliteInstance.query('COMMIT');
        inTransaction = false;
      },
      rollback: async () => {
        await pgliteInstance.query('ROLLBACK');
        inTransaction = false;
      }
    };
  } else {
    const client = await pool.connect();
    const handleClientError = (err) => {
      console.warn('[Database Client Error]:', err.message);
    };
    client.on('error', handleClientError);
    await client.query('BEGIN');
    let inTransaction = true;

    const safeRelease = () => {
      client.off('error', handleClientError);
      client.release();
    };

    return {
      query: (text, params) => client.query(text, params),
      release: () => {
        if (inTransaction) {
          client.query('ROLLBACK').catch(() => {});
          inTransaction = false;
        }
        safeRelease();
      },
      commit: async () => {
        await client.query('COMMIT');
        inTransaction = false;
        safeRelease();
      },
      rollback: async () => {
        await client.query('ROLLBACK');
        inTransaction = false;
        safeRelease();
      }
    };
  }
}

module.exports = {
  initDb,
  query,
  exec,
  getClient
};
