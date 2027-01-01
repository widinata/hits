import { createPool } from './index.ts';

export interface TableMigrationSpec {
  table: string;
  ddl: string;
}

export interface ColumnMigrationSpec {
  table: string;
  column: string;
  ddl: string;
}

export const REQUIRED_TABLES: readonly TableMigrationSpec[] = [
  {
    table: 'users',
    ddl: `CREATE TABLE IF NOT EXISTS users (
      id text PRIMARY KEY,
      uid text UNIQUE,
      name text NOT NULL,
      email text NOT NULL UNIQUE,
      phone text NOT NULL DEFAULT '',
      password_hash text NOT NULL,
      role text NOT NULL,
      status text NOT NULL,
      identity_number text NOT NULL DEFAULT '',
      nik text UNIQUE,
      registered_class text,
      registered_major text,
      otp_verified boolean NOT NULL DEFAULT false,
      must_change_password boolean NOT NULL DEFAULT false,
      avatar_url text,
      instagram_url text,
      tiktok_url text,
      linkedin_url text,
      other_social_url text,
      created_at text NOT NULL DEFAULT ''
    )`,
  },
  {
    table: 'otp_verifications',
    ddl: `CREATE TABLE IF NOT EXISTS otp_verifications (
      id text PRIMARY KEY,
      user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      email text NOT NULL,
      code_salt text NOT NULL,
      code_hash text NOT NULL,
      attempts integer NOT NULL DEFAULT 0,
      max_attempts integer NOT NULL DEFAULT 5,
      expires_at text NOT NULL,
      last_sent_at text NOT NULL,
      consumed_at text,
      created_at text NOT NULL
    )`,
  },
  {
    table: 'teachers',
    ddl: `CREATE TABLE IF NOT EXISTS teachers (
      id text PRIMARY KEY,
      user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      nip text NOT NULL,
      name text NOT NULL,
      department text NOT NULL
    )`,
  },
  {
    table: 'students',
    ddl: `CREATE TABLE IF NOT EXISTS students (
      id text PRIMARY KEY,
      user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      nis text NOT NULL UNIQUE,
      nik text UNIQUE,
      name text NOT NULL,
      class_name text NOT NULL,
      major text NOT NULL,
      teacher_id text NOT NULL,
      journal_unlock_count integer NOT NULL DEFAULT 0,
      journal_lock_bypass_date text,
      last_journal_unlock_by text,
      birth_place text,
      birth_date text,
      gender text,
      religion text,
      address text,
      parent_name text,
      parent_phone text,
      personal_summary text,
      languages text,
      skills text,
      certifications text,
      organizations text,
      hobbies text,
      height_cm integer,
      weight_kg integer,
      profile_completed_at text
    )`,
  },
  {
    table: 'practice_locations',
    ddl: `CREATE TABLE IF NOT EXISTS practice_locations (
      id text PRIMARY KEY,
      name text NOT NULL,
      industry_sector text NOT NULL,
      address text NOT NULL,
      latitude double precision NOT NULL,
      longitude double precision NOT NULL,
      radius_meters integer NOT NULL,
      dynamic_qr_code text NOT NULL,
      qr_updated_at text NOT NULL,
      google_view_url text,
      google_photo_url text,
      google_rating double precision,
      google_review_count integer,
      google_review_summary text,
      google_place_id text,
      google_photos_json jsonb,
      google_reviews_json jsonb,
      google_synced_at text
    )`,
  },
  {
    table: 'location_shifts',
    ddl: `CREATE TABLE IF NOT EXISTS location_shifts (
      id text PRIMARY KEY,
      location_id text NOT NULL REFERENCES practice_locations(id) ON DELETE CASCADE,
      shift_name text NOT NULL,
      start_time text NOT NULL,
      end_time text NOT NULL,
      description text NOT NULL DEFAULT ''
    )`,
  },
  {
    table: 'practice_admins',
    ddl: `CREATE TABLE IF NOT EXISTS practice_admins (
      id text PRIMARY KEY,
      user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      location_id text NOT NULL REFERENCES practice_locations(id) ON DELETE CASCADE,
      name text NOT NULL,
      position text NOT NULL
    )`,
  },
  {
    table: 'placements',
    ddl: `CREATE TABLE IF NOT EXISTS placements (
      id text PRIMARY KEY,
      student_id text NOT NULL REFERENCES students(id) ON DELETE CASCADE,
      location_id text NOT NULL REFERENCES practice_locations(id) ON DELETE CASCADE,
      practice_admin_id text NOT NULL,
      teacher_id text NOT NULL,
      start_date text NOT NULL,
      end_date text NOT NULL,
      practice_days jsonb NOT NULL,
      shift_name text NOT NULL,
      check_in_start text NOT NULL,
      check_out_end text NOT NULL,
      radius_meters integer NOT NULL,
      assigned_division text,
      status text NOT NULL
    )`,
  },
  {
    table: 'schedules',
    ddl: `CREATE TABLE IF NOT EXISTS schedules (
      id text PRIMARY KEY,
      placement_id text NOT NULL REFERENCES placements(id) ON DELETE CASCADE,
      student_id text NOT NULL REFERENCES students(id) ON DELETE CASCADE,
      date text NOT NULL,
      shift_name text NOT NULL,
      start_time text NOT NULL,
      end_time text NOT NULL,
      task_role text,
      is_holiday boolean NOT NULL DEFAULT false
    )`,
  },
  {
    table: 'attendance_records',
    ddl: `CREATE TABLE IF NOT EXISTS attendance_records (
      id text PRIMARY KEY,
      student_id text NOT NULL REFERENCES students(id) ON DELETE CASCADE,
      placement_id text NOT NULL,
      location_id text NOT NULL,
      date text NOT NULL,
      shift_name text NOT NULL,
      task_role text NOT NULL,
      attendance_type text NOT NULL DEFAULT 'praktek_ditempat',
      external_task_detail text,
      check_in_time text,
      check_out_time text,
      check_out_status text,
      overtime_confirmed boolean NOT NULL DEFAULT false,
      overtime_minutes integer,
      overtime_note text,
      check_in_lat double precision,
      check_in_lng double precision,
      check_in_accuracy_meters integer,
      distance_meters integer,
      device_info text NOT NULL,
      qr_verified boolean NOT NULL DEFAULT false,
      photo_proof_name text,
      photo_proof_url text,
      attendance_status text NOT NULL,
      validation_status text NOT NULL,
      incomplete_warning boolean NOT NULL DEFAULT false
    )`,
  },
  {
    table: 'attendance_validations',
    ddl: `CREATE TABLE IF NOT EXISTS attendance_validations (
      id text PRIMARY KEY,
      attendance_id text NOT NULL REFERENCES attendance_records(id) ON DELETE CASCADE,
      validator_id text NOT NULL,
      check_in_verdict text NOT NULL,
      check_out_verdict text NOT NULL,
      final_attendance_status text NOT NULL,
      activity_alignment text NOT NULL,
      scores jsonb NOT NULL,
      notes text NOT NULL,
      follow_up_flag text NOT NULL,
      validated_at text NOT NULL,
      teacher_validator_id text,
      teacher_validator_name text,
      teacher_verdict text,
      teacher_notes text,
      teacher_validated_at text
    )`,
  },
  {
    table: 'attendance_corrections',
    ddl: `CREATE TABLE IF NOT EXISTS attendance_corrections (
      id text PRIMARY KEY,
      attendance_id text NOT NULL REFERENCES attendance_records(id) ON DELETE CASCADE,
      student_id text NOT NULL,
      requested_by_user_id text NOT NULL,
      issue_type text NOT NULL,
      before_snapshot jsonb NOT NULL,
      proposed_change jsonb NOT NULL,
      reason text NOT NULL,
      evidence_file_name text,
      status text NOT NULL,
      reviewed_by_user_id text,
      reviewed_at text,
      review_note text,
      created_at text NOT NULL
    )`,
  },
  {
    table: 'leave_requests',
    ddl: `CREATE TABLE IF NOT EXISTS leave_requests (
      id text PRIMARY KEY,
      kind text NOT NULL,
      student_id text NOT NULL REFERENCES students(id) ON DELETE CASCADE,
      placement_id text NOT NULL,
      target_date text NOT NULL,
      duration_days integer NOT NULL,
      reason text NOT NULL,
      letter_type text NOT NULL,
      attachment_name text NOT NULL,
      attachment_url text,
      is_late_request boolean NOT NULL DEFAULT false,
      status text NOT NULL,
      submitted_at text NOT NULL,
      reviewed_by_user_id text,
      review_note text
    )`,
  },
  {
    table: 'daily_journals',
    ddl: `CREATE TABLE IF NOT EXISTS daily_journals (
      id text PRIMARY KEY,
      student_id text NOT NULL REFERENCES students(id) ON DELETE CASCADE,
      placement_id text NOT NULL,
      location_id text NOT NULL,
      date text NOT NULL,
      period_start_date text,
      period_end_date text,
      shift_name text NOT NULL,
      start_time text NOT NULL,
      end_time text NOT NULL,
      competency text NOT NULL,
      activities text NOT NULL,
      outcomes text NOT NULL,
      obstacles text NOT NULL,
      solutions text NOT NULL,
      reflection text NOT NULL,
      documentation_name text,
      evidence_url text,
      status text NOT NULL,
      attendance_mismatch boolean NOT NULL DEFAULT false,
      student_revision_note text,
      updated_at text NOT NULL
    )`,
  },
  {
    table: 'journal_reviews',
    ddl: `CREATE TABLE IF NOT EXISTS journal_reviews (
      id text PRIMARY KEY,
      journal_id text NOT NULL REFERENCES daily_journals(id) ON DELETE CASCADE,
      reviewer_user_id text NOT NULL,
      reviewer_role text NOT NULL,
      reviewer_name text NOT NULL,
      comment text NOT NULL,
      follow_up_instruction text,
      star_rating integer NOT NULL DEFAULT 5,
      star_note text,
      verdict text NOT NULL,
      created_at text NOT NULL
    )`,
  },
  {
    table: 'warnings',
    ddl: `CREATE TABLE IF NOT EXISTS warnings (
      id text PRIMARY KEY,
      student_id text NOT NULL REFERENCES students(id) ON DELETE CASCADE,
      location_id text NOT NULL,
      teacher_id text NOT NULL,
      priority text NOT NULL,
      category text NOT NULL,
      title text NOT NULL,
      description text NOT NULL,
      source text NOT NULL,
      status text NOT NULL,
      follow_up_notes text NOT NULL,
      student_response text,
      created_at text NOT NULL,
      updated_at text NOT NULL
    )`,
  },
  {
    table: 'activity_logs',
    ddl: `CREATE TABLE IF NOT EXISTS activity_logs (
      id text PRIMARY KEY,
      timestamp text NOT NULL,
      user_id text NOT NULL,
      user_name text NOT NULL,
      user_role text NOT NULL,
      action text NOT NULL,
      module text NOT NULL,
      record_id text NOT NULL,
      before_data text,
      after_data text,
      reason text NOT NULL,
      ip_address text NOT NULL,
      device text NOT NULL,
      result text NOT NULL,
      approval_id text,
      is_flagged boolean NOT NULL DEFAULT false,
      flag_label text
    )`,
  },
  {
    table: 'login_logs',
    ddl: `CREATE TABLE IF NOT EXISTS login_logs (
      id text PRIMARY KEY,
      timestamp text NOT NULL,
      email text NOT NULL,
      user_name text NOT NULL,
      role text NOT NULL,
      status text NOT NULL,
      ip_address text NOT NULL,
      device text NOT NULL,
      note text NOT NULL
    )`,
  },
  {
    table: 'system_settings',
    ddl: `CREATE TABLE IF NOT EXISTS system_settings (
      id text PRIMARY KEY,
      late_grace_minutes integer NOT NULL,
      default_radius_meters integer NOT NULL,
      max_gps_accuracy_meters integer NOT NULL,
      late_repeat_threshold integer NOT NULL,
      consecutive_alpa_threshold integer NOT NULL,
      validation_delay_hours integer NOT NULL,
      overdue_journal_days integer NOT NULL,
      count_late_as_present boolean NOT NULL,
      exclude_excused_from_denominator boolean NOT NULL,
      require_dynamic_qr boolean NOT NULL,
      allow_parent_sick_note boolean NOT NULL,
      active_archive_id text
    )`,
  },
  {
    table: 'otp_mail_configs',
    ddl: `CREATE TABLE IF NOT EXISTS otp_mail_configs (
      id text PRIMARY KEY,
      provider text NOT NULL DEFAULT 'disabled',
      from_name text NOT NULL DEFAULT 'SimaPraktik HITS',
      from_email text NOT NULL DEFAULT '',
      resend_api_key_enc text,
      smtp_host text,
      smtp_port integer,
      smtp_secure boolean NOT NULL DEFAULT true,
      smtp_user text,
      smtp_pass_enc text,
      updated_by_user_id text,
      updated_by_name text,
      updated_at text NOT NULL DEFAULT ''
    )`,
  },
  {
    table: 'session_archives',
    ddl: `CREATE TABLE IF NOT EXISTS session_archives (
      id text PRIMARY KEY,
      title text NOT NULL,
      academic_year text NOT NULL,
      created_at text NOT NULL,
      created_by_user_id text NOT NULL,
      created_by_name text NOT NULL,
      summary_json jsonb NOT NULL,
      snapshot_json jsonb NOT NULL
    )`,
  },
  {
    table: 'teacher_visits',
    ddl: `CREATE TABLE IF NOT EXISTS teacher_visits (
      id text PRIMARY KEY,
      teacher_id text NOT NULL,
      teacher_user_id text NOT NULL,
      teacher_name text NOT NULL,
      location_id text NOT NULL,
      location_name text NOT NULL,
      visit_date text NOT NULL,
      admin_contact_name text NOT NULL,
      activity_description text NOT NULL,
      obstacles text NOT NULL,
      special_notes text NOT NULL,
      admin_interview_summary text NOT NULL,
      attachment_name text,
      attachment_data_url text,
      observations_json jsonb NOT NULL,
      created_at text NOT NULL,
      updated_at text NOT NULL
    )`,
  },
];

export const REQUIRED_COLUMNS: readonly ColumnMigrationSpec[] = [
  { table: 'users', column: 'uid', ddl: `ALTER TABLE users ADD COLUMN IF NOT EXISTS uid text` },
  {
    table: 'users',
    column: 'otp_verified',
    ddl: `ALTER TABLE users ADD COLUMN IF NOT EXISTS otp_verified boolean NOT NULL DEFAULT false`,
  },
  {
    table: 'users',
    column: 'avatar_url',
    ddl: `ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_url text`,
  },
  {
    table: 'users',
    column: 'instagram_url',
    ddl: `ALTER TABLE users ADD COLUMN IF NOT EXISTS instagram_url text`,
  },
  {
    table: 'users',
    column: 'tiktok_url',
    ddl: `ALTER TABLE users ADD COLUMN IF NOT EXISTS tiktok_url text`,
  },
  {
    table: 'users',
    column: 'linkedin_url',
    ddl: `ALTER TABLE users ADD COLUMN IF NOT EXISTS linkedin_url text`,
  },
  {
    table: 'users',
    column: 'other_social_url',
    ddl: `ALTER TABLE users ADD COLUMN IF NOT EXISTS other_social_url text`,
  },
  {
    table: 'users',
    column: 'nik',
    ddl: `ALTER TABLE users ADD COLUMN IF NOT EXISTS nik text`,
  },
  {
    table: 'students',
    column: 'nik',
    ddl: `ALTER TABLE students ADD COLUMN IF NOT EXISTS nik text`,
  },
  {
    table: 'location_shifts',
    column: 'description',
    ddl: `ALTER TABLE location_shifts ADD COLUMN IF NOT EXISTS description text NOT NULL DEFAULT ''`,
  },
  {
    table: 'placements',
    column: 'assigned_division',
    ddl: `ALTER TABLE placements ADD COLUMN IF NOT EXISTS assigned_division text`,
  },
  {
    table: 'schedules',
    column: 'task_role',
    ddl: `ALTER TABLE schedules ADD COLUMN IF NOT EXISTS task_role text`,
  },
  {
    table: 'schedules',
    column: 'is_holiday',
    ddl: `ALTER TABLE schedules ADD COLUMN IF NOT EXISTS is_holiday boolean NOT NULL DEFAULT false`,
  },
  {
    table: 'attendance_records',
    column: 'check_in_accuracy_meters',
    ddl: `ALTER TABLE attendance_records ADD COLUMN IF NOT EXISTS check_in_accuracy_meters integer`,
  },
  {
    table: 'attendance_records',
    column: 'distance_meters',
    ddl: `ALTER TABLE attendance_records ADD COLUMN IF NOT EXISTS distance_meters integer`,
  },
  {
    table: 'attendance_records',
    column: 'qr_verified',
    ddl: `ALTER TABLE attendance_records ADD COLUMN IF NOT EXISTS qr_verified boolean NOT NULL DEFAULT false`,
  },
  {
    table: 'attendance_records',
    column: 'photo_proof_name',
    ddl: `ALTER TABLE attendance_records ADD COLUMN IF NOT EXISTS photo_proof_name text`,
  },
  {
    table: 'attendance_records',
    column: 'incomplete_warning',
    ddl: `ALTER TABLE attendance_records ADD COLUMN IF NOT EXISTS incomplete_warning boolean NOT NULL DEFAULT false`,
  },
  {
    table: 'attendance_records',
    column: 'attendance_type',
    ddl: `ALTER TABLE attendance_records ADD COLUMN IF NOT EXISTS attendance_type text NOT NULL DEFAULT 'praktek_ditempat'`,
  },
  {
    table: 'attendance_records',
    column: 'external_task_detail',
    ddl: `ALTER TABLE attendance_records ADD COLUMN IF NOT EXISTS external_task_detail text`,
  },
  {
    table: 'attendance_records',
    column: 'check_out_status',
    ddl: `ALTER TABLE attendance_records ADD COLUMN IF NOT EXISTS check_out_status text`,
  },
  {
    table: 'attendance_records',
    column: 'overtime_confirmed',
    ddl: `ALTER TABLE attendance_records ADD COLUMN IF NOT EXISTS overtime_confirmed boolean NOT NULL DEFAULT false`,
  },
  {
    table: 'attendance_records',
    column: 'overtime_minutes',
    ddl: `ALTER TABLE attendance_records ADD COLUMN IF NOT EXISTS overtime_minutes integer`,
  },
  {
    table: 'attendance_records',
    column: 'overtime_note',
    ddl: `ALTER TABLE attendance_records ADD COLUMN IF NOT EXISTS overtime_note text`,
  },
  {
    table: 'leave_requests',
    column: 'is_late_request',
    ddl: `ALTER TABLE leave_requests ADD COLUMN IF NOT EXISTS is_late_request boolean NOT NULL DEFAULT false`,
  },
  {
    table: 'leave_requests',
    column: 'attachment_url',
    ddl: `ALTER TABLE leave_requests ADD COLUMN IF NOT EXISTS attachment_url text`,
  },
  {
    table: 'daily_journals',
    column: 'evidence_url',
    ddl: `ALTER TABLE daily_journals ADD COLUMN IF NOT EXISTS evidence_url text`,
  },
  {
    table: 'daily_journals',
    column: 'attendance_mismatch',
    ddl: `ALTER TABLE daily_journals ADD COLUMN IF NOT EXISTS attendance_mismatch boolean NOT NULL DEFAULT false`,
  },
  {
    table: 'daily_journals',
    column: 'student_revision_note',
    ddl: `ALTER TABLE daily_journals ADD COLUMN IF NOT EXISTS student_revision_note text`,
  },
  {
    table: 'journal_reviews',
    column: 'follow_up_instruction',
    ddl: `ALTER TABLE journal_reviews ADD COLUMN IF NOT EXISTS follow_up_instruction text`,
  },
  {
    table: 'journal_reviews',
    column: 'star_rating',
    ddl: `ALTER TABLE journal_reviews ADD COLUMN IF NOT EXISTS star_rating integer NOT NULL DEFAULT 5`,
  },
  {
    table: 'journal_reviews',
    column: 'star_note',
    ddl: `ALTER TABLE journal_reviews ADD COLUMN IF NOT EXISTS star_note text`,
  },
  {
    table: 'warnings',
    column: 'student_response',
    ddl: `ALTER TABLE warnings ADD COLUMN IF NOT EXISTS student_response text`,
  },
  {
    table: 'activity_logs',
    column: 'approval_id',
    ddl: `ALTER TABLE activity_logs ADD COLUMN IF NOT EXISTS approval_id text`,
  },
  {
    table: 'activity_logs',
    column: 'is_flagged',
    ddl: `ALTER TABLE activity_logs ADD COLUMN IF NOT EXISTS is_flagged boolean NOT NULL DEFAULT false`,
  },
  {
    table: 'activity_logs',
    column: 'flag_label',
    ddl: `ALTER TABLE activity_logs ADD COLUMN IF NOT EXISTS flag_label text`,
  },
  {
    table: 'system_settings',
    column: 'active_archive_id',
    ddl: `ALTER TABLE system_settings ADD COLUMN IF NOT EXISTS active_archive_id text`,
  },
  {
    table: 'attendance_validations',
    column: 'teacher_validator_id',
    ddl: `ALTER TABLE attendance_validations ADD COLUMN IF NOT EXISTS teacher_validator_id text`,
  },
  {
    table: 'attendance_validations',
    column: 'teacher_validator_name',
    ddl: `ALTER TABLE attendance_validations ADD COLUMN IF NOT EXISTS teacher_validator_name text`,
  },
  {
    table: 'attendance_validations',
    column: 'teacher_verdict',
    ddl: `ALTER TABLE attendance_validations ADD COLUMN IF NOT EXISTS teacher_verdict text`,
  },
  {
    table: 'attendance_validations',
    column: 'teacher_notes',
    ddl: `ALTER TABLE attendance_validations ADD COLUMN IF NOT EXISTS teacher_notes text`,
  },
  {
    table: 'attendance_validations',
    column: 'teacher_validated_at',
    ddl: `ALTER TABLE attendance_validations ADD COLUMN IF NOT EXISTS teacher_validated_at text`,
  },
  {
    table: 'students',
    column: 'journal_unlock_count',
    ddl: `ALTER TABLE students ADD COLUMN IF NOT EXISTS journal_unlock_count integer NOT NULL DEFAULT 0`,
  },
  {
    table: 'students',
    column: 'journal_lock_bypass_date',
    ddl: `ALTER TABLE students ADD COLUMN IF NOT EXISTS journal_lock_bypass_date text`,
  },
  {
    table: 'students',
    column: 'last_journal_unlock_by',
    ddl: `ALTER TABLE students ADD COLUMN IF NOT EXISTS last_journal_unlock_by text`,
  },
  {
    table: 'practice_locations',
    column: 'google_view_url',
    ddl: `ALTER TABLE practice_locations ADD COLUMN IF NOT EXISTS google_view_url text`,
  },
  {
    table: 'practice_locations',
    column: 'google_photo_url',
    ddl: `ALTER TABLE practice_locations ADD COLUMN IF NOT EXISTS google_photo_url text`,
  },
  {
    table: 'practice_locations',
    column: 'google_rating',
    ddl: `ALTER TABLE practice_locations ADD COLUMN IF NOT EXISTS google_rating double precision`,
  },
  {
    table: 'practice_locations',
    column: 'google_review_count',
    ddl: `ALTER TABLE practice_locations ADD COLUMN IF NOT EXISTS google_review_count integer`,
  },
  {
    table: 'practice_locations',
    column: 'google_review_summary',
    ddl: `ALTER TABLE practice_locations ADD COLUMN IF NOT EXISTS google_review_summary text`,
  },
  {
    table: 'practice_locations',
    column: 'google_place_id',
    ddl: `ALTER TABLE practice_locations ADD COLUMN IF NOT EXISTS google_place_id text`,
  },
  {
    table: 'practice_locations',
    column: 'google_photos_json',
    ddl: `ALTER TABLE practice_locations ADD COLUMN IF NOT EXISTS google_photos_json jsonb`,
  },
  {
    table: 'practice_locations',
    column: 'google_reviews_json',
    ddl: `ALTER TABLE practice_locations ADD COLUMN IF NOT EXISTS google_reviews_json jsonb`,
  },
  {
    table: 'practice_locations',
    column: 'google_synced_at',
    ddl: `ALTER TABLE practice_locations ADD COLUMN IF NOT EXISTS google_synced_at text`,
  },
  {
    table: 'daily_journals',
    column: 'period_start_date',
    ddl: `ALTER TABLE daily_journals ADD COLUMN IF NOT EXISTS period_start_date text`,
  },
  {
    table: 'daily_journals',
    column: 'period_end_date',
    ddl: `ALTER TABLE daily_journals ADD COLUMN IF NOT EXISTS period_end_date text`,
  },
  {
    table: 'users',
    column: 'registered_class',
    ddl: `ALTER TABLE users ADD COLUMN IF NOT EXISTS registered_class text`,
  },
  {
    table: 'users',
    column: 'registered_major',
    ddl: `ALTER TABLE users ADD COLUMN IF NOT EXISTS registered_major text`,
  },
  {
    table: 'attendance_records',
    column: 'photo_proof_url',
    ddl: `ALTER TABLE attendance_records ADD COLUMN IF NOT EXISTS photo_proof_url text`,
  },
  {
    table: 'users',
    column: 'must_change_password',
    ddl: `ALTER TABLE users ADD COLUMN IF NOT EXISTS must_change_password boolean NOT NULL DEFAULT false`,
  },
  { table: 'students', column: 'birth_place', ddl: `ALTER TABLE students ADD COLUMN IF NOT EXISTS birth_place text` },
  { table: 'students', column: 'birth_date', ddl: `ALTER TABLE students ADD COLUMN IF NOT EXISTS birth_date text` },
  { table: 'students', column: 'gender', ddl: `ALTER TABLE students ADD COLUMN IF NOT EXISTS gender text` },
  { table: 'students', column: 'religion', ddl: `ALTER TABLE students ADD COLUMN IF NOT EXISTS religion text` },
  { table: 'students', column: 'address', ddl: `ALTER TABLE students ADD COLUMN IF NOT EXISTS address text` },
  { table: 'students', column: 'parent_name', ddl: `ALTER TABLE students ADD COLUMN IF NOT EXISTS parent_name text` },
  { table: 'students', column: 'parent_phone', ddl: `ALTER TABLE students ADD COLUMN IF NOT EXISTS parent_phone text` },
  { table: 'students', column: 'personal_summary', ddl: `ALTER TABLE students ADD COLUMN IF NOT EXISTS personal_summary text` },
  { table: 'students', column: 'languages', ddl: `ALTER TABLE students ADD COLUMN IF NOT EXISTS languages text` },
  { table: 'students', column: 'skills', ddl: `ALTER TABLE students ADD COLUMN IF NOT EXISTS skills text` },
  { table: 'students', column: 'certifications', ddl: `ALTER TABLE students ADD COLUMN IF NOT EXISTS certifications text` },
  { table: 'students', column: 'organizations', ddl: `ALTER TABLE students ADD COLUMN IF NOT EXISTS organizations text` },
  { table: 'students', column: 'hobbies', ddl: `ALTER TABLE students ADD COLUMN IF NOT EXISTS hobbies text` },
  { table: 'students', column: 'height_cm', ddl: `ALTER TABLE students ADD COLUMN IF NOT EXISTS height_cm integer` },
  { table: 'students', column: 'weight_kg', ddl: `ALTER TABLE students ADD COLUMN IF NOT EXISTS weight_kg integer` },
  { table: 'students', column: 'profile_completed_at', ddl: `ALTER TABLE students ADD COLUMN IF NOT EXISTS profile_completed_at text` },
];

let schemaSyncPromise: Promise<void> | null = null;

/**
 * Inspects information_schema.columns first (read-only) so databases that are already
 * up-to-date execute ZERO DDL statements (avoiding 42501 permission errors on restricted roles),
 * while older Neon/Postgres databases with missing tables or columns get upgraded automatically.
 */
export async function ensureRuntimeSchemaSynced(): Promise<void> {
  if (schemaSyncPromise) {
    return schemaSyncPromise;
  }

  schemaSyncPromise = (async () => {
    try {
      const pool = createPool();
      const { rows } = await pool.query<{ table_name: string; column_name: string }>(
        `SELECT table_name, column_name
         FROM information_schema.columns
         WHERE table_schema = 'public'`
      );

      const existingTables = new Set(rows.map((r) => r.table_name));
      const existingColumns = new Set(rows.map((r) => `${r.table_name}.${r.column_name}`));

      const pendingDdl: string[] = [];
      for (const spec of REQUIRED_TABLES) {
        if (!existingTables.has(spec.table)) {
          pendingDdl.push(spec.ddl);
        }
      }
      for (const col of REQUIRED_COLUMNS) {
        if (!existingColumns.has(`${col.table}.${col.column}`)) {
          // If the table was just added above, its CREATE TABLE already includes all columns,
          // so only emit ALTER TABLE for tables that already existed without this column.
          if (existingTables.has(col.table)) {
            pendingDdl.push(col.ddl);
          }
        }
      }

      try {
        if (pendingDdl.length > 0) {
          await pool.query(`${pendingDdl.join(';\n')};`);
        }
      } catch {
        for (const ddl of pendingDdl) {
          await pool.query(ddl);
        }
      }

      // Ensure unique indexes for student anti-duplication keys (idempotent)
      const uniqueIndexDdls = [
        `CREATE UNIQUE INDEX IF NOT EXISTS users_nik_unique ON users (nik) WHERE nik IS NOT NULL`,
        `CREATE UNIQUE INDEX IF NOT EXISTS students_nik_unique ON students (nik) WHERE nik IS NOT NULL`,
        `CREATE UNIQUE INDEX IF NOT EXISTS students_nis_unique ON students (nis)`,
      ];
      for (const idxDdl of uniqueIndexDdls) {
        try {
          await pool.query(idxDdl);
        } catch {
          // Ignore if role lacks DDL permissions or legacy duplicate exists
        }
      }

      // Idempotently backfill admin_industri identity_number to sequential adminhitsXXXX
      try {
        const { rows: adminRows } = await pool.query<{
          id: string;
          identity_number: string;
        }>(
          `SELECT id, identity_number
           FROM users
           WHERE role = 'admin_industri'
           ORDER BY created_at ASC, id ASC`
        );
        const canonicalRe = /^adminhits(\d{4,})$/i;
        const usedNumbers = new Set<number>();
        for (const row of adminRows) {
          const m = canonicalRe.exec((row.identity_number ?? '').trim());
          if (m) {
            const num = Number.parseInt(m[1], 10);
            if (Number.isFinite(num) && num > 0) usedNumbers.add(num);
          }
        }
        let nextNum = 1;
        const seenCanonical = new Set<string>();
        for (const row of adminRows) {
          const raw = (row.identity_number ?? '').trim();
          const m = canonicalRe.exec(raw);
          if (m && !seenCanonical.has(raw.toLowerCase())) {
            seenCanonical.add(raw.toLowerCase());
            continue;
          }
          while (usedNumbers.has(nextNum)) {
            nextNum++;
          }
          const assigned = `adminhits${String(nextNum).padStart(4, '0')}`;
          usedNumbers.add(nextNum);
          seenCanonical.add(assigned.toLowerCase());
          nextNum++;
          await pool.query(
            `UPDATE users SET identity_number = $1 WHERE id = $2`,
            [assigned, row.id]
          );
        }
      } catch (backfillErr) {
        console.warn('Admin key code backfill skipped:', backfillErr);
      }
    } catch (error) {
      schemaSyncPromise = null;
      throw error;
    }
  })();

  return schemaSyncPromise;
}

export function resetRuntimeSchemaSyncCache(): void {
  schemaSyncPromise = null;
}
