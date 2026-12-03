const { Pool } = require('pg');
const path = require('path');
const fs = require('fs');

let pool = null;
let pgliteInstance = null;
let isPGlite = false;

// Initialize Database Connection
async function initDb() {
  const connectionString = process.env.DATABASE_URL;

  if (connectionString && connectionString.startsWith('postgres')) {
    console.log('[Database] Connecting to PostgreSQL via pg.Pool (Neon / Remote DB)...');
    pool = new Pool({
      connectionString,
      ssl: process.env.NODE_ENV === 'production' || connectionString.includes('neon.tech') 
        ? { rejectUnauthorized: false } 
        : false,
      max: 20,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 10000,
    });

    pool.on('error', (err) => {
      console.error('[Database Pool Error]:', err.message);
    });

    // Test connection
    const client = await pool.connect();
    client.release();
    console.log('[Database] PostgreSQL connected successfully.');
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
      const res = await pool.query(text, params);
      return res;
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
    await client.query('BEGIN');
    let inTransaction = true;

    return {
      query: (text, params) => client.query(text, params),
      release: () => {
        if (inTransaction) {
          client.query('ROLLBACK').catch(() => {});
          inTransaction = false;
        }
        client.release();
      },
      commit: async () => {
        await client.query('COMMIT');
        inTransaction = false;
        client.release();
      },
      rollback: async () => {
        await client.query('ROLLBACK');
        inTransaction = false;
        client.release();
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
