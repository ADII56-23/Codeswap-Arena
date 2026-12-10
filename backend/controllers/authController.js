const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const db = require('../database/db');
const config = require('../config/config');
const { success, error } = require('../utils/response');
const { logAudit } = require('../utils/auditLogger');
const { findEventByCode, insertParticipantWithUniqueCode } = require('../utils/contestCode');
const { emitParticipantChange } = require('../socket/socketManager');

function generateToken(payload) {
  return jwt.sign(payload, config.jwtSecret, { expiresIn: config.jwtExpiresIn });
}

function buildStudentPayload(student, activeParticipant = null) {
  const activeEventId = activeParticipant?.event_id || null;
  const activeParticipantId = activeParticipant?.id || null;
  const effectivePreferredLang = activeParticipant?.preferred_language || student.preferred_language || 'python';

  return {
    tokenPayload: {
      id: activeParticipantId || student.id,
      studentId: student.id,
      participantId: activeParticipantId,
      eventId: activeEventId,
      participantCode: activeParticipant?.participant_code || null,
      email: student.email,
      name: activeParticipant?.display_name || student.full_name,
      preferredLanguage: effectivePreferredLang,
      role: 'student',
    },
    user: {
      id: activeParticipantId || student.id,
      studentId: student.id,
      participantId: activeParticipantId,
      eventId: activeEventId,
      event_id: activeEventId,
      event_name: activeParticipant?.event_name || null,
      event_status: activeParticipant?.event_status || null,
      participantCode: activeParticipant?.participant_code || null,
      participant_code: activeParticipant?.participant_code || null,
      full_name: student.full_name,
      display_name: activeParticipant?.display_name || student.full_name,
      name: activeParticipant?.display_name || student.full_name,
      email: student.email,
      institution: student.institution || '',
      bio: student.bio || '',
      avatar: student.avatar || null,
      preferred_language: effectivePreferredLang,
      preferredLanguage: effectivePreferredLang,
      is_eliminated: Boolean(activeParticipant?.is_eliminated),
      eliminated_round: activeParticipant?.eliminated_round || null,
      role: 'student',
    },
  };
}

async function fetchLatestStudentParticipant(studentId, specificEventId = null) {
  if (!studentId) return null;
  const query = specificEventId
    ? `SELECT p.*, e.name as event_name, e.status as event_status
       FROM participants p
       JOIN events e ON p.event_id = e.id
       WHERE p.student_id = $1 AND p.event_id = $2 AND e.is_deleted = FALSE
       ORDER BY p.joined_at DESC LIMIT 1`
    : `SELECT p.*, e.name as event_name, e.status as event_status
       FROM participants p
       JOIN events e ON p.event_id = e.id
       WHERE p.student_id = $1 AND e.is_deleted = FALSE AND p.status = 'active'
       ORDER BY CASE WHEN e.status = 'live' THEN 0 WHEN e.status = 'upcoming' THEN 1 ELSE 2 END, p.joined_at DESC
       LIMIT 1`;
  const params = specificEventId ? [studentId, specificEventId] : [studentId];
  const res = await db.query(query, params);
  return res.rows[0] || null;
}

// Student Registration
async function registerStudent(req, res) {
  try {
    const { full_name, email, password, confirm_password, institution, preferred_language } = req.body;

    if (!full_name || !email || !password) {
      return error(res, 'Full name, email, and password are required.', 400);
    }

    if (confirm_password !== undefined && password !== confirm_password) {
      return error(res, 'Passwords do not match.', 400);
    }

    if (password.length < 6) {
      return error(res, 'Password must be at least 6 characters long.', 400);
    }

    const cleanEmail = email.toLowerCase().trim();
    const existing = await db.query('SELECT id FROM students WHERE email = $1', [cleanEmail]);
    if (existing.rows.length > 0) {
      return error(res, 'A student account with this email already exists.', 409);
    }

    const allowedLangs = ['python', 'javascript', 'cpp', 'java', 'c'];
    const cleanLang = allowedLangs.includes(String(preferred_language || '').toLowerCase())
      ? String(preferred_language).toLowerCase()
      : 'python';

    const studentId = uuidv4();
    const passwordHash = await bcrypt.hash(password, 10);

    const result = await db.query(
      `INSERT INTO students (id, full_name, email, password_hash, institution, preferred_language)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, full_name, email, institution, preferred_language, bio, is_active, created_at`,
      [studentId, full_name.trim(), cleanEmail, passwordHash, institution?.trim() || null, cleanLang]
    );

    const student = result.rows[0];
    const { tokenPayload, user } = buildStudentPayload(student, null);
    const token = generateToken(tokenPayload);

    await logAudit({
      actorId: student.id,
      actorRole: 'student',
      action: 'STUDENT_REGISTERED',
      details: { email: student.email }
    });

    return success(res, { token, user }, 'Student account created successfully.', 201);
  } catch (err) {
    console.error('[Student Register Error]:', err);
    return error(res, 'Student registration failed.', 500, err.message);
  }
}

// Student Login
async function loginStudent(req, res) {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return error(res, 'Email and password are required.', 400);
    }

    const result = await db.query(
      `SELECT * FROM students WHERE email = $1`,
      [email.toLowerCase().trim()]
    );

    if (result.rows.length === 0) {
      return error(res, 'Invalid email or password.', 401);
    }

    const student = result.rows[0];
    if (!student.is_active) {
      return error(res, 'Your student account is currently inactive.', 403);
    }

    const isMatch = await bcrypt.compare(password, student.password_hash);
    if (!isMatch) {
      return error(res, 'Invalid email or password.', 401);
    }

    const activeParticipant = await fetchLatestStudentParticipant(student.id);
    const { tokenPayload, user } = buildStudentPayload(student, activeParticipant);
    const token = generateToken(tokenPayload);

    await logAudit({
      eventId: activeParticipant?.event_id || null,
      actorId: student.id,
      actorRole: 'student',
      action: 'STUDENT_LOGIN',
      details: { email: student.email }
    });

    return success(res, { token, user }, 'Student login successful.');
  } catch (err) {
    console.error('[Student Login Error]:', err);
    return error(res, 'Student login failed.', 500, err.message);
  }
}

// Signed-in Student Joins or Enters a Contest by Code / PIN or Event ID
async function joinContestAsStudent(req, res) {
  try {
    const studentId = req.user.studentId || (req.user.role === 'student' ? req.user.id : null);
    if (!studentId) {
      return error(res, 'Please sign in with a Student Account first.', 403);
    }

    const studentRes = await db.query(`SELECT * FROM students WHERE id = $1`, [studentId]);
    if (studentRes.rows.length === 0) return error(res, 'Student account not found.', 404);
    const student = studentRes.rows[0];

    const { code, event_id, display_name, preferred_language } = req.body;
    let event = null;
    if (code && String(code).trim()) {
      event = await findEventByCode(code);
      if (!event) return error(res, 'No contest found matching that Contest Code or PIN.', 404);
    } else if (event_id) {
      const evRes = await db.query(
        `SELECT * FROM events WHERE id = $1 AND is_deleted = FALSE AND visibility = 'public'`,
        [event_id]
      );
      if (evRes.rows.length === 0) return error(res, 'Public contest not found.', 404);
      event = evRes.rows[0];
    } else {
      return error(res, 'Contest Code / PIN or Contest ID is required.', 400);
    }

    if (event.status === 'archived' || event.status === 'completed') {
      return error(res, `This contest has already ${event.status}.`, 400);
    }

    const allowedLangs = Array.isArray(event.allowed_languages) && event.allowed_languages.length > 0
      ? event.allowed_languages
      : ['python'];
    const requestedLang = String(preferred_language || student.preferred_language || allowedLangs[0]).toLowerCase();
    const chosenLang = allowedLangs.includes(requestedLang) ? requestedLang : allowedLangs[0];
    const cleanName = String(display_name || student.full_name).trim();

    let participant = await fetchLatestStudentParticipant(student.id, event.id);
    let isNew = false;

    if (!participant) {
      // Check if an unlinked participant with same display_name exists in this contest
      const byNameRes = await db.query(
        `SELECT p.*, e.name as event_name, e.status as event_status
         FROM participants p
         JOIN events e ON p.event_id = e.id
         WHERE p.event_id = $1 AND p.student_id IS NULL AND LOWER(p.display_name) = LOWER($2)
         LIMIT 1`,
        [event.id, cleanName]
      );

      if (byNameRes.rows.length > 0) {
        participant = byNameRes.rows[0];
        await db.query(`UPDATE participants SET student_id = $1, email = COALESCE(email, $2) WHERE id = $3`, [student.id, student.email, participant.id]);
      } else {
        const countRes = await db.query(`SELECT COUNT(*) FROM participants WHERE event_id = $1`, [event.id]);
        if (parseInt(countRes.rows[0].count, 10) >= event.max_participants) {
          return error(res, 'This contest has reached maximum participant capacity.', 400);
        }

        const { id: pId } = await insertParticipantWithUniqueCode({
          eventId: event.id,
          prefix: 'TEAM',
          displayName: cleanName,
          email: student.email,
          preferredLanguage: chosenLang,
          accessCodeHash: null,
          status: 'active',
          studentId: student.id,
        });
        isNew = true;
        participant = await fetchLatestStudentParticipant(student.id, event.id);
        if (!participant) {
          const pFallback = await db.query(`SELECT p.*, e.name as event_name, e.status as event_status FROM participants p JOIN events e ON p.event_id = e.id WHERE p.id = $1`, [pId]);
          participant = pFallback.rows[0];
        }
      }
    }

    if (participant.status !== 'active') {
      return error(res, `Your team entry in this contest is currently ${participant.status}.`, 403);
    }

    const { tokenPayload, user } = buildStudentPayload(student, participant);
    const token = generateToken(tokenPayload);

    emitParticipantChange(event.id, event.organizer_id, isNew ? 'student_joined' : 'student_resumed');

    return success(
      res,
      { token, user, isNew },
      isNew ? `Joined ${event.name} successfully!` : `Switched active contest to ${event.name}.`,
      isNew ? 201 : 200
    );
  } catch (err) {
    console.error('[Student Join Contest Error]:', err);
    return error(res, 'Failed to join contest.', 500, err.message);
  }
}

// Switch active contest among student's enrolled contests
async function switchStudentContest(req, res) {
  try {
    const studentId = req.user.studentId;
    const { event_id } = req.body;
    if (!studentId || !event_id) {
      return error(res, 'Student account and Event ID are required.', 400);
    }

    const studentRes = await db.query(`SELECT * FROM students WHERE id = $1`, [studentId]);
    if (studentRes.rows.length === 0) return error(res, 'Student not found.', 404);
    const student = studentRes.rows[0];

    const participant = await fetchLatestStudentParticipant(student.id, event_id);
    if (!participant) {
      return error(res, 'You have not joined this contest yet.', 404);
    }

    const { tokenPayload, user } = buildStudentPayload(student, participant);
    const token = generateToken(tokenPayload);

    return success(res, { token, user }, `Active contest switched to ${participant.event_name}.`);
  } catch (err) {
    console.error('[Switch Student Contest Error]:', err);
    return error(res, 'Failed to switch contest.', 500, err.message);
  }
}

// List contests joined by the signed-in student + open public contests
async function getStudentContests(req, res) {
  try {
    const studentId = req.user.studentId || null;
    const currentEventId = req.user.eventId || null;

    let enrolled = [];
    if (studentId) {
      const enrolledRes = await db.query(
        `SELECT p.id as participant_id, p.participant_code, p.display_name, p.preferred_language, p.is_eliminated, p.joined_at,
                e.id as event_id, e.name as event_name, e.description, e.contest_code, e.status as event_status, e.visibility, e.allowed_languages, e.total_rounds
         FROM participants p
         JOIN events e ON p.event_id = e.id
         WHERE p.student_id = $1 AND e.is_deleted = FALSE
         ORDER BY p.joined_at DESC`,
        [studentId]
      );
      enrolled = enrolledRes.rows;
    } else if (currentEventId) {
      const singleRes = await db.query(
        `SELECT p.id as participant_id, p.participant_code, p.display_name, p.preferred_language, p.is_eliminated, p.joined_at,
                e.id as event_id, e.name as event_name, e.description, e.contest_code, e.status as event_status, e.visibility, e.allowed_languages, e.total_rounds
         FROM participants p
         JOIN events e ON p.event_id = e.id
         WHERE p.id = $1 AND e.is_deleted = FALSE`,
        [req.user.id]
      );
      enrolled = singleRes.rows;
    }

    const publicRes = await db.query(
      `SELECT e.id, e.name, e.description, e.contest_code, e.status, e.allowed_languages, e.total_rounds,
              o.full_name as organizer_name,
              (SELECT COUNT(*) FROM participants WHERE event_id = e.id AND status = 'active')::int as registered_count
       FROM events e
       JOIN organizers o ON e.organizer_id = o.id
       WHERE e.visibility = 'public' AND e.is_deleted = FALSE AND e.status IN ('upcoming', 'live')
       ORDER BY CASE WHEN e.status = 'live' THEN 0 ELSE 1 END, e.created_at DESC
       LIMIT 12`
    );

    return success(res, {
      enrolledContests: enrolled,
      publicContests: publicRes.rows,
      activeEventId: currentEventId,
    });
  } catch (err) {
    console.error('[Get Student Contests Error]:', err);
    return error(res, 'Failed to fetch contests.', 500, err.message);
  }
}

// Update signed-in student profile
async function updateStudentProfile(req, res) {
  try {
    const studentId = req.user.studentId;
    if (!studentId) {
      return error(res, 'Profile editing requires a registered Student Account.', 403);
    }

    const { full_name, institution, preferred_language, bio, avatar } = req.body;
    const allowedLangs = ['python', 'javascript', 'cpp', 'java', 'c'];
    const cleanLang = preferred_language && allowedLangs.includes(String(preferred_language).toLowerCase())
      ? String(preferred_language).toLowerCase()
      : null;

    const shouldUpdateAvatar = avatar !== undefined;
    const cleanAvatar = shouldUpdateAvatar ? (String(avatar || '').trim().slice(0, 64) || null) : null;

    const result = await db.query(
      `UPDATE students SET
        full_name = COALESCE($1, full_name),
        institution = COALESCE($2, institution),
        preferred_language = COALESCE($3, preferred_language),
        bio = COALESCE($4, bio),
        avatar = CASE WHEN $5::boolean THEN $6 ELSE avatar END,
        updated_at = CURRENT_TIMESTAMP
       WHERE id = $7
       RETURNING id, full_name, email, institution, preferred_language, bio, avatar, is_active, created_at`,
      [
        full_name?.trim() || null,
        institution !== undefined ? institution.trim() : null,
        cleanLang,
        bio !== undefined ? bio.trim() : null,
        shouldUpdateAvatar,
        cleanAvatar,
        studentId,
      ]
    );

    if (result.rows.length === 0) return error(res, 'Student not found.', 404);
    const student = result.rows[0];
    const activeParticipant = req.user.eventId ? await fetchLatestStudentParticipant(student.id, req.user.eventId) : null;
    const { user } = buildStudentPayload(student, activeParticipant);

    return success(res, { user }, 'Student profile updated successfully.');
  } catch (err) {
    console.error('[Update Student Profile Error]:', err);
    return error(res, 'Failed to update profile.', 500, err.message);
  }
}

// Update signed-in organizer profile
async function updateOrganizerProfile(req, res) {
  try {
    if (req.user.role !== 'organizer') {
      return error(res, 'Organizer access required.', 403);
    }

    const { full_name, organization, bio, avatar } = req.body;
    const shouldUpdateAvatar = avatar !== undefined;
    const cleanAvatar = shouldUpdateAvatar ? (String(avatar || '').trim().slice(0, 64) || null) : null;

    const result = await db.query(
      `UPDATE organizers SET
        full_name = COALESCE($1, full_name),
        organization = COALESCE($2, organization),
        bio = COALESCE($3, bio),
        avatar = CASE WHEN $4::boolean THEN $5 ELSE avatar END,
        updated_at = CURRENT_TIMESTAMP
       WHERE id = $6
       RETURNING id, full_name, email, organization, bio, avatar, is_active, created_at`,
      [
        full_name?.trim() || null,
        organization !== undefined ? organization.trim() : null,
        bio !== undefined ? bio.trim() : null,
        shouldUpdateAvatar,
        cleanAvatar,
        req.user.id,
      ]
    );

    if (result.rows.length === 0) return error(res, 'Organizer not found.', 404);
    return success(res, { user: { ...result.rows[0], role: 'organizer' } }, 'Organizer profile updated successfully.');
  } catch (err) {
    console.error('[Update Organizer Profile Error]:', err);
    return error(res, 'Failed to update organizer profile.', 500, err.message);
  }
}

// Organizer Registration
async function registerOrganizer(req, res) {
  try {
    const { full_name, email, password, confirm_password, organization, bio } = req.body;

    if (!full_name || !email || !password) {
      return error(res, 'Full name, email, and password are required.', 400);
    }

    if (password !== confirm_password) {
      return error(res, 'Passwords do not match.', 400);
    }

    if (password.length < 6) {
      return error(res, 'Password must be at least 6 characters long.', 400);
    }

    // Check if email already registered
    const existing = await db.query('SELECT id FROM organizers WHERE email = $1', [email.toLowerCase().trim()]);
    if (existing.rows.length > 0) {
      return error(res, 'An organizer account with this email already exists.', 409);
    }

    const orgId = uuidv4();
    const passwordHash = await bcrypt.hash(password, 10);

    const result = await db.query(
      `INSERT INTO organizers (id, full_name, email, password_hash, organization, bio)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, full_name, email, organization, bio, is_active, created_at`,
      [orgId, full_name.trim(), email.toLowerCase().trim(), passwordHash, organization || null, bio || null]
    );

    const organizer = result.rows[0];
    const token = generateToken({
      id: organizer.id,
      email: organizer.email,
      name: organizer.full_name,
      role: 'organizer'
    });

    await logAudit({
      actorId: organizer.id,
      actorRole: 'organizer',
      action: 'ORGANIZER_REGISTERED',
      details: { email: organizer.email }
    });

    return success(res, { token, user: { ...organizer, role: 'organizer' } }, 'Organizer registered successfully.', 201);
  } catch (err) {
    console.error('[Auth Error]:', err);
    return error(res, 'Organizer registration failed.', 500, err.message);
  }
}

// Organizer Login
async function loginOrganizer(req, res) {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return error(res, 'Email and password are required.', 400);
    }

    const result = await db.query(
      `SELECT * FROM organizers WHERE email = $1`,
      [email.toLowerCase().trim()]
    );

    if (result.rows.length === 0) {
      return error(res, 'Invalid credentials.', 401);
    }

    const organizer = result.rows[0];

    if (!organizer.is_active) {
      return error(res, 'Your organizer account has been suspended by the platform administrator.', 403);
    }

    const isMatch = await bcrypt.compare(password, organizer.password_hash);
    if (!isMatch) {
      return error(res, 'Invalid credentials.', 401);
    }

    const token = generateToken({
      id: organizer.id,
      email: organizer.email,
      name: organizer.full_name,
      role: 'organizer'
    });

    await logAudit({
      actorId: organizer.id,
      actorRole: 'organizer',
      action: 'ORGANIZER_LOGIN',
      details: { email: organizer.email }
    });

    const { password_hash, ...safeUser } = organizer;
    return success(res, { token, user: { ...safeUser, role: 'organizer' } }, 'Login successful.');
  } catch (err) {
    console.error('[Auth Error]:', err);
    return error(res, 'Organizer login failed.', 500, err.message);
  }
}

// Participant Login
// Supports: PIN or EventId + participant_code + access_code
async function loginParticipant(req, res) {
  try {
    const { event_id, pin, participant_code, access_code } = req.body;

    if (!participant_code || !access_code) {
      return error(res, 'Participant ID and Access Code are required.', 400);
    }

    let targetEventId = event_id;

    // If PIN is provided, find event matching PIN
    if (pin) {
      const allEvents = await db.query(`SELECT id, pin_hash, visibility FROM events WHERE is_deleted = FALSE`);
      let matchedEventId = null;

      for (const ev of allEvents.rows) {
        if (ev.pin_hash && (await bcrypt.compare(pin.trim(), ev.pin_hash))) {
          matchedEventId = ev.id;
          break;
        }
      }

      if (!matchedEventId) {
        return error(res, 'Invalid contest PIN.', 401);
      }
      targetEventId = matchedEventId;
    }

    if (!targetEventId) {
      return error(res, 'Contest PIN or Contest ID is required.', 400);
    }

    // Find participant
    const partRes = await db.query(
      `SELECT p.*, e.name as event_name, e.status as event_status, e.visibility
       FROM participants p
       JOIN events e ON p.event_id = e.id
       WHERE p.event_id = $1 AND UPPER(p.participant_code) = UPPER($2)`,
      [targetEventId, participant_code.trim()]
    );

    if (partRes.rows.length === 0) {
      return error(res, 'Participant not found for this contest.', 404);
    }

    const participant = partRes.rows[0];

    if (participant.status !== 'active') {
      return error(res, `Participant account is currently ${participant.status}.`, 403);
    }

    // Verify access code
    const isMatch = await bcrypt.compare(access_code.trim(), participant.access_code_hash);
    if (!isMatch) {
      return error(res, 'Invalid access code.', 401);
    }

    const token = generateToken({
      id: participant.id,
      participantId: participant.id,
      eventId: participant.event_id,
      participantCode: participant.participant_code,
      name: participant.display_name,
      preferredLanguage: participant.preferred_language || null,
      role: 'participant'
    });

    await logAudit({
      eventId: participant.event_id,
      actorId: participant.id,
      actorRole: 'participant',
      action: 'PARTICIPANT_LOGIN',
      details: { participant_code: participant.participant_code }
    });

    const { access_code_hash, ...safeParticipant } = participant;
    return success(res, { token, user: { ...safeParticipant, role: 'participant' } }, 'Participant login successful.');
  } catch (err) {
    console.error('[Auth Error]:', err);
    return error(res, 'Participant login failed.', 500, err.message);
  }
}

// Direct Student / Team Entry: Enter Contest Code + Name + Allowed Language (no password/account required)
async function directEnterParticipant(req, res) {
  try {
    const { code, event_id, display_name, preferred_language } = req.body;

    if (!display_name || !String(display_name).trim()) {
      return error(res, 'Please enter your name or team name.', 400);
    }

    let event = null;
    if (code && String(code).trim()) {
      event = await findEventByCode(code);
      if (!event) {
        return error(res, 'No contest found with that contest code.', 404);
      }
    } else if (event_id) {
      const evRes = await db.query(
        `SELECT * FROM events WHERE id = $1 AND is_deleted = FALSE AND visibility = 'public'`,
        [event_id]
      );
      if (evRes.rows.length === 0) {
        return error(res, 'Public contest not found. Please provide a valid contest code.', 404);
      }
      event = evRes.rows[0];
    } else {
      return error(res, 'Please enter the contest code.', 400);
    }

    if (event.status === 'archived' || event.status === 'completed') {
      return error(res, `This contest has already ${event.status}.`, 400);
    }

    const cleanName = String(display_name).trim();
    const allowedLangs = Array.isArray(event.allowed_languages) && event.allowed_languages.length > 0
      ? event.allowed_languages
      : ['python'];

    let chosenLang = preferred_language ? String(preferred_language).trim().toLowerCase() : allowedLangs[0];
    if (!allowedLangs.includes(chosenLang)) {
      return error(res, `Selected language '${chosenLang}' is not enabled for this contest. Choose from: ${allowedLangs.join(', ')}.`, 400);
    }

    let callerStudentId = null;
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      try {
        const decoded = jwt.verify(authHeader.split(' ')[1], config.jwtSecret);
        if (decoded?.studentId) callerStudentId = decoded.studentId;
      } catch (_) {}
    }

    // Check if this student or name/team already exists in the contest
    const existingRes = callerStudentId
      ? await db.query(
          `SELECT p.*, e.name as event_name, e.status as event_status, e.visibility
           FROM participants p
           JOIN events e ON p.event_id = e.id
           WHERE p.event_id = $1 AND (p.student_id = $2 OR LOWER(p.display_name) = LOWER($3))
           ORDER BY CASE WHEN p.student_id = $2 THEN 0 ELSE 1 END
           LIMIT 1`,
          [event.id, callerStudentId, cleanName]
        )
      : await db.query(
          `SELECT p.*, e.name as event_name, e.status as event_status, e.visibility
           FROM participants p
           JOIN events e ON p.event_id = e.id
           WHERE p.event_id = $1 AND LOWER(p.display_name) = LOWER($2)
           LIMIT 1`,
          [event.id, cleanName]
        );

    let participant;
    let isNew = false;

    if (existingRes.rows.length > 0) {
      participant = existingRes.rows[0];
      if (participant.status !== 'active') {
        return error(res, `Your team entry is currently ${participant.status}. Contact the organizer.`, 403);
      }
      if (callerStudentId && !participant.student_id) {
        await db.query(`UPDATE participants SET student_id = $1 WHERE id = $2`, [callerStudentId, participant.id]);
        participant.student_id = callerStudentId;
      }
      // Update preferred language if not set yet and no modification submitted
      if (preferred_language && !participant.preferred_language) {
        await db.query(`UPDATE participants SET preferred_language = $1 WHERE id = $2`, [chosenLang, participant.id]);
        participant.preferred_language = chosenLang;
      }
    } else {
      // Check capacity
      const countRes = await db.query(`SELECT COUNT(*) FROM participants WHERE event_id = $1`, [event.id]);
      const currentCount = parseInt(countRes.rows[0].count, 10);
      if (currentCount >= event.max_participants) {
        return error(res, 'This contest has reached maximum participant capacity.', 400);
      }

      const { id: pId } = await insertParticipantWithUniqueCode({
        eventId: event.id,
        prefix: 'TEAM',
        displayName: cleanName,
        preferredLanguage: chosenLang,
        accessCodeHash: null,
        status: 'active',
        studentId: callerStudentId,
      });

      isNew = true;
      const insertedRes = await db.query(
        `SELECT p.*, e.name as event_name, e.status as event_status, e.visibility
         FROM participants p
         JOIN events e ON p.event_id = e.id
         WHERE p.id = $1`,
        [pId]
      );
      participant = insertedRes.rows[0];
    }

    let token;
    let responseUser;
    if (callerStudentId) {
      const stRes = await db.query(`SELECT * FROM students WHERE id = $1`, [callerStudentId]);
      if (stRes.rows.length > 0) {
        const built = buildStudentPayload(stRes.rows[0], participant);
        token = generateToken(built.tokenPayload);
        responseUser = built.user;
      }
    }
    if (!token) {
      token = generateToken({
        id: participant.id,
        participantId: participant.id,
        eventId: participant.event_id,
        participantCode: participant.participant_code,
        name: participant.display_name,
        preferredLanguage: participant.preferred_language,
        role: 'participant'
      });
      const { access_code_hash, ...safeParticipant } = participant;
      responseUser = { ...safeParticipant, role: 'participant' };
    }

    await logAudit({
      eventId: participant.event_id,
      actorId: participant.id,
      actorRole: responseUser.role,
      action: isNew ? 'PARTICIPANT_DIRECT_JOINED' : 'PARTICIPANT_DIRECT_RESUMED',
      details: { display_name: participant.display_name, preferred_language: participant.preferred_language }
    });

    emitParticipantChange(participant.event_id, event.organizer_id, isNew ? 'direct_joined' : 'direct_resumed');

    return success(
      res,
      { token, user: responseUser, isNew },
      isNew ? 'Entered contest successfully!' : 'Welcome back! Resumed your contest session.',
      isNew ? 201 : 200
    );
  } catch (err) {
    console.error('[Direct Enter Error]:', err);
    return error(res, 'Failed to enter contest.', 500, err.message);
  }
}

// Platform Administrator Login
async function loginAdmin(req, res) {
  try {
    const { username_or_email, password } = req.body;

    if (!username_or_email || !password) {
      return error(res, 'Username/Email and password are required.', 400);
    }

    const result = await db.query(
      `SELECT * FROM platform_admins WHERE username = $1 OR email = $1`,
      [username_or_email.trim()]
    );

    if (result.rows.length === 0) {
      return error(res, 'Invalid administrator credentials.', 401);
    }

    const admin = result.rows[0];
    const isMatch = await bcrypt.compare(password, admin.password_hash);
    if (!isMatch) {
      return error(res, 'Invalid administrator credentials.', 401);
    }

    const token = generateToken({
      id: admin.id,
      username: admin.username,
      email: admin.email,
      name: admin.username,
      role: 'admin'
    });

    await logAudit({
      actorId: admin.id,
      actorRole: 'admin',
      action: 'ADMIN_LOGIN',
      details: { username: admin.username }
    });

    const { password_hash, ...safeAdmin } = admin;
    return success(res, { token, user: { ...safeAdmin, role: 'admin' } }, 'Admin login successful.');
  } catch (err) {
    console.error('[Auth Error]:', err);
    return error(res, 'Admin login failed.', 500, err.message);
  }
}

// Current User Profile (/api/auth/me)
async function getMe(req, res) {
  try {
    const { id, role } = req.user;

    if (role === 'organizer') {
      const result = await db.query(
        `SELECT id, full_name, email, bio, organization, avatar, is_active, created_at FROM organizers WHERE id = $1`,
        [id]
      );
      if (result.rows.length === 0) return error(res, 'Organizer not found.', 404);
      return success(res, { user: { ...result.rows[0], role: 'organizer' } });
    }

    if (role === 'student') {
      const studentId = req.user.studentId || id;
      const stRes = await db.query(
        `SELECT id, full_name, email, institution, preferred_language, bio, avatar, is_active, created_at FROM students WHERE id = $1`,
        [studentId]
      );
      if (stRes.rows.length === 0) return error(res, 'Student not found.', 404);
      const student = stRes.rows[0];
      const activeParticipant = req.user.eventId
        ? await fetchLatestStudentParticipant(student.id, req.user.eventId)
        : await fetchLatestStudentParticipant(student.id);
      const { user } = buildStudentPayload(student, activeParticipant);
      return success(res, { user });
    }

    if (role === 'participant') {
      const result = await db.query(
        `SELECT p.id, p.event_id, p.participant_code, p.display_name, p.preferred_language, p.is_eliminated, p.eliminated_round, p.status, e.name as event_name, e.status as event_status, e.max_errors_per_submission
         FROM participants p
         JOIN events e ON p.event_id = e.id
         WHERE p.id = $1`,
        [id]
      );
      if (result.rows.length === 0) return error(res, 'Participant not found.', 404);
      const row = result.rows[0];
      return success(res, { user: { ...row, eventId: row.event_id, participantCode: row.participant_code, name: row.display_name, role: 'participant' } });
    }

    if (role === 'admin') {
      const result = await db.query(
        `SELECT id, username, email, created_at FROM platform_admins WHERE id = $1`,
        [id]
      );
      if (result.rows.length === 0) return error(res, 'Admin not found.', 404);
      return success(res, { user: { ...result.rows[0], role: 'admin' } });
    }

    return error(res, 'Unknown role.', 400);
  } catch (err) {
    console.error('[Auth Error]:', err);
    return error(res, 'Failed to fetch user profile.', 500, err.message);
  }
}

module.exports = {
  registerOrganizer,
  loginOrganizer,
  registerStudent,
  loginStudent,
  joinContestAsStudent,
  switchStudentContest,
  getStudentContests,
  updateStudentProfile,
  updateOrganizerProfile,
  loginParticipant,
  directEnterParticipant,
  loginAdmin,
  getMe
};
