require('dotenv').config();
const { v4: uuidv4 } = require('uuid');
const path = require('path');
const fs = require('fs');
const bcrypt = require('bcryptjs');
const db = require('./db');

async function seed() {
  console.log('[Seeder] Starting CodeSwap Arena database seeding...');
  await db.initDb();

  // Ensure the schema exists before resetting data (idempotent on fresh DBs)
  const schemaPath = path.join(__dirname, 'schema.sql');
  const schemaSql = fs.readFileSync(schemaPath, 'utf8');
  await db.exec(schemaSql);

  // Reset tables to a clean, deterministic baseline so re-running the seed
  // (e.g. after a simulation) always starts from the same state. Deletes are
  // ordered child-first to respect FK constraints.
  console.log('[Seeder] Resetting existing data for a clean seed...');
  await db.query('DELETE FROM evaluation_details');
  await db.query('DELETE FROM evaluations');
  await db.query('DELETE FROM debug_submissions');
  await db.query('DELETE FROM swap_assignments');
  await db.query('DELETE FROM modification_submissions');
  await db.query('DELETE FROM code_assignments');
  await db.query('DELETE FROM test_cases');
  await db.query('DELETE FROM code_blocks');
  await db.query('DELETE FROM organizer_members');
  await db.query('DELETE FROM participants');
  await db.query('DELETE FROM rounds');
  await db.query('DELETE FROM execution_runs');
  await db.query('DELETE FROM audit_logs');
  await db.query('DELETE FROM abuse_reports');
  await db.query('DELETE FROM events');
  await db.query('DELETE FROM organizers');
  await db.query('DELETE FROM platform_admins');
  await db.query('DELETE FROM platform_settings');

  try {
    // 1. Platform Admin
    const adminId = uuidv4();
    const adminPassHash = await bcrypt.hash('Admin@123456', 10);
    await db.query(
      `INSERT INTO platform_admins (id, username, email, password_hash)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (email) DO NOTHING`,
      [adminId, 'admin', 'admin@codeswaparena.com', adminPassHash]
    );
    console.log('✓ Admin seeded: admin@codeswaparena.com / Admin@123456');

    // 2. Organizers
    const org1Id = uuidv4();
    const org2Id = uuidv4();
    const orgPassHash = await bcrypt.hash('Organizer@123', 10);

    await db.query(
      `INSERT INTO organizers (id, full_name, email, password_hash, bio, organization)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (email) DO NOTHING`,
      [org1Id, 'Prof. Alex Rivera', 'alex@university.edu', orgPassHash, 'Computer Science Professor & Competitive Programming Coach', 'Metro State University']
    );

    await db.query(
      `INSERT INTO organizers (id, full_name, email, password_hash, bio, organization)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (email) DO NOTHING`,
      [org2Id, 'Sarah Connor', 'sarah@techclub.org', orgPassHash, 'Lead Hackathon Coordinator', 'Tech Club Global']
    );
    console.log('✓ Organizers seeded: alex@university.edu, sarah@techclub.org / Organizer@123');

    // Fetch actual organizer IDs in case they already existed
    const org1Res = await db.query(`SELECT id FROM organizers WHERE email = $1`, ['alex@university.edu']);
    const actualOrg1Id = org1Res.rows[0].id;
    const org2Res = await db.query(`SELECT id FROM organizers WHERE email = $1`, ['sarah@techclub.org']);
    const actualOrg2Id = org2Res.rows[0].id;

    // 3. Events (Contests)
    const event1Id = uuidv4();
    const event2Id = uuidv4();
    const event3Id = uuidv4();

    const privatePinHash = await bcrypt.hash('889900', 10);

    const now = new Date();
    const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
    const nextWeek = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

    // Event 1: Public Live Contest
    await db.query(
      `INSERT INTO events (id, organizer_id, name, description, banner_url, visibility, contest_code, allowed_languages, max_participants, max_errors_per_submission, start_time, end_time, total_rounds, rules, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
       ON CONFLICT DO NOTHING`,
      [
        event1Id,
        actualOrg1Id,
        'Algorithmic Bug Hunt 2026',
        'Receive ready-made ~40-line algorithms, introduce up to 6 intentional errors, swap anonymously with another team, and race to repair the code!',
        'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?w=800&auto=format&fit=crop&q=80',
        'public',
        'BUG2026',
        ['python', 'javascript', 'cpp', 'java', 'c'],
        50,
        6,
        now,
        nextWeek,
        4,
        '1. Teams do not write the base program — modify only the provided ~40-line code.\n2. Insert at most 6 intentional, reasonable errors.\n3. Fastest completely fixed team advances; otherwise fewest unresolved errors wins.',
        'live'
      ]
    );

    // Event 2: Private Upcoming Contest with PIN
    await db.query(
      `INSERT INTO events (id, organizer_id, name, description, banner_url, visibility, contest_code, pin_hash, allowed_languages, max_participants, max_errors_per_submission, start_time, end_time, total_rounds, rules, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)
       ON CONFLICT DO NOTHING`,
      [
        event2Id,
        actualOrg1Id,
        'Elite Systems Debugging Derby',
        'Exclusive invitational 4-round debugging tournament. Enter Contest PIN 889900 and your team name to participate.',
        'https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?w=800&auto=format&fit=crop&q=80',
        'private',
        '889900',
        privatePinHash,
        ['cpp', 'c', 'java'],
        20,
        6,
        tomorrow,
        nextWeek,
        4,
        'Private 4-round tournament with decreasing timers. Max 6 intentional errors per submission.',
        'upcoming'
      ]
    );

    // Event 3: Organizer 2's Public Contest
    await db.query(
      `INSERT INTO events (id, organizer_id, name, description, banner_url, visibility, contest_code, allowed_languages, max_participants, max_errors_per_submission, start_time, end_time, total_rounds, rules, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
       ON CONFLICT DO NOTHING`,
      [
        event3Id,
        actualOrg2Id,
        'Web Stack CodeSwap Battle',
        'Fast-paced 4-round JavaScript & Python debugging showdown. Test your bug-spotting speed!',
        'https://images.unsplash.com/photo-1555066931-4365d14bab8c?w=800&auto=format&fit=crop&q=80',
        'public',
        'WEB2026',
        ['javascript', 'python'],
        40,
        6,
        now,
        tomorrow,
        4,
        'JavaScript ES6+ and Python 3. Standard library only. Max 6 errors allowed.',
        'live'
      ]
    );
    console.log('✓ Sample events seeded (Codes: BUG2026, PIN 889900, WEB2026; 4-round format)');

    // 4. Co-Organizer Member
    await db.query(
      `INSERT INTO organizer_members (id, event_id, organizer_id, invited_email, permissions, status)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT DO NOTHING`,
      [
        uuidv4(),
        event1Id,
        actualOrg2Id,
        'sarah@techclub.org',
        JSON.stringify({
          view_contest: true,
          manage_participants: true,
          manage_code_blocks: true,
          manage_rounds: false,
          configure_assignments: true,
          configure_swaps: true,
          view_submissions: true,
          evaluate_submissions: true,
          manage_leaderboard: true,
          publish_results: false
        }),
        'accepted'
      ]
    );
    console.log('✓ Co-organizer membership seeded (Sarah invited to Algorithmic Bug Hunt)');

    // 5. Ready-made ~40-line Code Challenges across 5 Languages
    const challenges = [
      {
        title: 'Python: Two Sum & Pair Analyzer (~40 lines)',
        description: 'Given an array of integers and a target integer, find indices of two numbers that add up to the target. Maintain array validation, lookup map logic, index ordering, and formatted output.',
        language: 'python',
        difficulty: 'easy',
        original_code: `import sys

def parse_input(raw_text):
    lines = [line.strip() for line in raw_text.splitlines() if line.strip()]
    if len(lines) < 2:
        return [], None
    tokens = lines[0].replace(",", " ").split()
    nums = []
    for token in tokens:
        nums.append(int(token))
    target = int(lines[1])
    return nums, target

def validate_inputs(nums, target):
    if target is None:
        return False
    if len(nums) < 2:
        return False
    return True

def two_sum(nums, target):
    lookup = {}
    for idx, num in enumerate(nums):
        complement = target - num
        if complement in lookup:
            first = lookup[complement]
            second = idx
            if first < second:
                return [first, second]
            return [second, first]
        if num not in lookup:
            lookup[num] = idx
    return []

def main():
    raw = sys.stdin.read()
    nums, target = parse_input(raw)
    if not validate_inputs(nums, target):
        return
    result = two_sum(nums, target)
    if len(result) == 2:
        print(f"{result[0]} {result[1]}")
    else:
        print("-1 -1")

if __name__ == "__main__":
    main()
`,
        input_format: 'Line 1: Space or comma-separated integers\nLine 2: Target integer',
        expected_output: 'Indices of the two numbers separated by a space',
        tests: [
          { is_hidden: false, input: '2 7 11 15\n9', expected: '0 1', marks: 10 },
          { is_hidden: true, input: '3 2 4\n6', expected: '1 2', marks: 25 },
          { is_hidden: true, input: '3 3\n6', expected: '0 1', marks: 25 }
        ]
      },
      {
        title: 'JavaScript: Bracket Sequence Validator (~40 lines)',
        description: 'Determine whether an input bracket sequence containing (), {}, and [] is properly balanced and nested. Keep stack matching, closing checks, and final boolean formatting intact.',
        language: 'javascript',
        difficulty: 'easy',
        original_code: `const fs = require('fs');

function getMatchingOpener(closingChar) {
    const pairs = {
        ')': '(',
        '}': '{',
        ']': '['
    };
    return pairs[closingChar] || null;
}

function isOpeningBracket(ch) {
    return ch === '(' || ch === '{' || ch === '[';
}

function isValidBracketSequence(inputStr) {
    if (typeof inputStr !== 'string') {
        return false;
    }
    const cleaned = inputStr.trim();
    const stack = [];
    for (let i = 0; i < cleaned.length; i++) {
        const ch = cleaned[i];
        if (isOpeningBracket(ch)) {
            stack.push(ch);
        } else {
            const expectedOpener = getMatchingOpener(ch);
            if (expectedOpener !== null) {
                if (stack.length === 0) {
                    return false;
                }
                const top = stack.pop();
                if (top !== expectedOpener) {
                    return false;
                }
            }
        }
    }
    return stack.length === 0;
}

function main() {
    const rawInput = fs.readFileSync(0, 'utf-8').trim();
    const valid = isValidBracketSequence(rawInput);
    console.log(valid ? 'true' : 'false');
}

main();
`,
        input_format: 'Single line with string of brackets',
        expected_output: 'true or false',
        tests: [
          { is_hidden: false, input: '()[]{}', expected: 'true', marks: 10 },
          { is_hidden: true, input: '([)]', expected: 'false', marks: 25 },
          { is_hidden: true, input: '{[]}', expected: 'true', marks: 25 }
        ]
      },
      {
        title: 'C++: Maximum Subarray Sum (Kadane) (~40 lines)',
        description: 'Find the contiguous non-empty subarray with the maximum sum using Kadane algorithm. Preserve edge-case handling for all-negative arrays and large totals.',
        language: 'cpp',
        difficulty: 'medium',
        original_code: `#include <iostream>
#include <vector>
#include <algorithm>
#include <climits>

using namespace std;

bool readInput(int &n, vector<int> &nums) {
    if (!(cin >> n) || n <= 0) {
        return false;
    }
    nums.resize(n);
    for (int i = 0; i < n; i++) {
        if (!(cin >> nums[i])) {
            return false;
        }
    }
    return true;
}

long long computeMaxSubarraySum(const vector<int> &nums) {
    long long maxSoFar = nums[0];
    long long currentMax = nums[0];

    for (size_t i = 1; i < nums.size(); i++) {
        long long val = nums[i];
        if (currentMax + val > val) {
            currentMax = currentMax + val;
        } else {
            currentMax = val;
        }
        if (currentMax > maxSoFar) {
            maxSoFar = currentMax;
        }
    }
    return maxSoFar;
}

int main() {
    int n = 0;
    vector<int> nums;
    if (!readInput(n, nums)) {
        return 0;
    }
    long long answer = computeMaxSubarraySum(nums);
    cout << answer << endl;
    return 0;
}
`,
        input_format: 'Line 1: N (number of elements)\nLine 2: N space-separated integers',
        expected_output: 'Maximum contiguous subarray sum',
        tests: [
          { is_hidden: false, input: '9\n-2 1 -3 4 -1 2 1 -5 4', expected: '6', marks: 10 },
          { is_hidden: true, input: '5\n5 4 -1 7 8', expected: '23', marks: 25 },
          { is_hidden: true, input: '3\n-5 -2 -9', expected: '-2', marks: 25 }
        ]
      },
      {
        title: 'Java: Palindrome Number Verifier (~40 lines)',
        description: 'Determine whether a signed integer reads identically forwards and backwards without converting to strings. Preserve negative checks, trailing-zero checks, and half-reversal.',
        language: 'java',
        difficulty: 'easy',
        original_code: `import java.util.Scanner;

public class Solution {
    public static boolean hasInvalidEdgeCondition(int x) {
        if (x < 0) {
            return true;
        }
        if (x % 10 == 0 && x != 0) {
            return true;
        }
        return false;
    }

    public static int reverseHalfDigits(int x) {
        int reverted = 0;
        int temp = x;
        while (temp > reverted) {
            int digit = temp % 10;
            reverted = reverted * 10 + digit;
            temp /= 10;
        }
        return reverted;
    }

    public static boolean isPalindrome(int x) {
        if (hasInvalidEdgeCondition(x)) {
            return false;
        }
        int reverted = 0;
        int current = x;
        while (current > reverted) {
            reverted = reverted * 10 + (current % 10);
            current /= 10;
        }
        return current == reverted || current == reverted / 10;
    }

    public static void main(String[] args) {
        Scanner scanner = new Scanner(System.in);
        if (scanner.hasNextInt()) {
            int x = scanner.nextInt();
            System.out.println(isPalindrome(x) ? "true" : "false");
        }
        scanner.close();
    }
}
`,
        input_format: 'Single integer x',
        expected_output: 'true or false',
        tests: [
          { is_hidden: false, input: '121', expected: 'true', marks: 10 },
          { is_hidden: true, input: '-121', expected: 'false', marks: 25 },
          { is_hidden: true, input: '10', expected: 'false', marks: 25 }
        ]
      },
      {
        title: 'C: Prime Factor Distinct Counter (~40 lines)',
        description: 'Compute the count of distinct prime factors of a positive integer N efficiently using trial division.',
        language: 'c',
        difficulty: 'medium',
        original_code: `#include <stdio.h>

long long stripFactor(long long n, long long factor, int *found) {
    if (n % factor == 0) {
        *found = 1;
        while (n % factor == 0) {
            n /= factor;
        }
    } else {
        *found = 0;
    }
    return n;
}

int countUniquePrimeFactors(long long n) {
    if (n <= 1) {
        return 0;
    }
    int count = 0;
    int found = 0;

    n = stripFactor(n, 2, &found);
    if (found) {
        count++;
    }

    for (long long i = 3; i * i <= n; i += 2) {
        n = stripFactor(n, i, &found);
        if (found) {
            count++;
        }
    }

    if (n > 2) {
        count++;
    }
    return count;
}

int main() {
    long long n = 0;
    if (scanf("%lld", &n) == 1) {
        int total = countUniquePrimeFactors(n);
        printf("%d\\n", total);
    }
    return 0;
}
`,
        input_format: 'Single integer N',
        expected_output: 'Count of unique prime factors',
        tests: [
          { is_hidden: false, input: '60', expected: '3', marks: 10 },
          { is_hidden: true, input: '13', expected: '1', marks: 25 },
          { is_hidden: true, input: '315', expected: '3', marks: 25 }
        ]
      }
    ];

    const seededBlockIds = [];
    for (const ch of challenges) {
      const blockId = uuidv4();
      seededBlockIds.push({ id: blockId, lang: ch.language });
      await db.query(
        `INSERT INTO code_blocks (id, event_id, organizer_id, title, description, language, difficulty, original_code, input_format, expected_output)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
        [blockId, event1Id, actualOrg1Id, ch.title, ch.description, ch.language, ch.difficulty, ch.original_code, ch.input_format, ch.expected_output]
      );

      for (const t of ch.tests) {
        await db.query(
          `INSERT INTO test_cases (id, code_block_id, is_hidden, input_data, expected_output, marks)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [uuidv4(), blockId, t.is_hidden, t.input, t.expected, t.marks]
        );
      }
    }
    console.log(`✓ Seeded ${challenges.length} code challenges across all 5 languages with public and hidden test cases`);

    // 6. Participants for Event 1 (10 simulated participants)
    const accessCodePlain = 'SWAP2026';
    const accessCodeHash = await bcrypt.hash(accessCodePlain, 10);
    const participantIds = [];

    const participantNames = [
      'Alex Mercer', 'Bianca Vance', 'Charlie Zhao', 'Daria Vance', 'Ethan Hunt',
      'Farah Khan', 'Gabriel Roy', 'Hanna Abbott', 'Ian Malcolm', 'Julia Roberts'
    ];

    const langOrder = ['python', 'javascript', 'cpp', 'java', 'c'];
    for (let i = 0; i < participantNames.length; i++) {
      const pId = uuidv4();
      const pCode = `PART${String(i + 1).padStart(3, '0')}`;
      const prefLang = langOrder[i % langOrder.length];
      participantIds.push({ id: pId, code: pCode, name: participantNames[i], lang: prefLang });

      await db.query(
        `INSERT INTO participants (id, event_id, participant_code, display_name, email, preferred_language, access_code_hash)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [pId, event1Id, pCode, participantNames[i], `student${i + 1}@arena.local`, prefLang, accessCodeHash]
      );
    }
    console.log(`✓ Seeded 10 participants (PART001 to PART010, Access Code: ${accessCodePlain})`);

    // 7. Seed 4 Rounds with decreasing time limits for Event 1
    const round1Id = uuidv4();
    const roundConfigs = [
      { id: round1Id, num: 1, name: 'Round 1: Opening Qualifier', desc: 'Introduce max 6 bugs in your assigned ~40-line program, swap anonymously, and debug fast!', bugM: 15, debugM: 25, status: 'bug_introduction' },
      { id: uuidv4(), num: 2, name: 'Round 2: Elimination Round', desc: 'Decreased timer challenge for advancing teams.', bugM: 12, debugM: 20, status: 'preparation' },
      { id: uuidv4(), num: 3, name: 'Round 3: Semi-Finals', desc: 'High-speed sabotage and repair showdown.', bugM: 10, debugM: 15, status: 'preparation' },
      { id: uuidv4(), num: 4, name: 'Round 4: Grand Finals', desc: 'Final championship round with tightest time limit.', bugM: 8, debugM: 10, status: 'preparation' }
    ];

    for (const rc of roundConfigs) {
      await db.query(
        `INSERT INTO rounds (id, event_id, round_number, round_name, description, bug_intro_duration_minutes, debug_duration_minutes, max_errors, status, time_remaining_seconds)
         VALUES ($1, $2, $3, $4, $5, $6, $7, 6, $8, $9)`,
        [rc.id, event1Id, rc.num, rc.name, rc.desc, rc.bugM, rc.debugM, rc.status, rc.bugM * 60]
      );
    }

    // Assign challenges matching each participant's preferred language for Round 1
    for (let i = 0; i < participantIds.length; i++) {
      const assignedBlock = seededBlockIds.find((b) => b.lang === participantIds[i].lang) || seededBlockIds[i % seededBlockIds.length];
      await db.query(
        `INSERT INTO code_assignments (id, round_id, participant_id, code_block_id)
         VALUES ($1, $2, $3, $4)`,
        [uuidv4(), round1Id, participantIds[i].id, assignedBlock.id]
      );
    }
    console.log('✓ 4 rounds created (decreasing time limits) and language-matched ~40-line challenges assigned');

    // 8. Platform Settings
    await db.query(
      `INSERT INTO platform_settings (key, value)
       VALUES ($1, $2)
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
      ['general', JSON.stringify({
        platform_name: 'CodeSwap Arena',
        tagline: 'Create. Swap. Debug. Win.',
        allow_registrations: true,
        max_contests_per_organizer: 20,
        default_execution_engine: 'judge0',
        maintenance_mode: false
      })]
    );
    console.log('✓ Platform settings initialized');

    console.log('\n======================================================');
    console.log('🎉 SEEDING COMPLETED SUCCESSFULLY!');
    console.log('======================================================');
    console.log('Platform Admin:  admin@codeswaparena.com / Admin@123456');
    console.log('Organizer 1:     alex@university.edu / Organizer@123');
    console.log('Organizer 2:     sarah@techclub.org / Organizer@123');
    console.log('Direct Student:  Contest Code: BUG2026 (or PIN 889900 / WEB2026) + Team Name + Language');
    console.log('Legacy Student:  Participant Code: PART001 | Access Code: SWAP2026');
    console.log('======================================================\n');

    process.exit(0);
  } catch (err) {
    console.error('[Seeder Error]:', err);
    process.exit(1);
  }
}

if (require.main === module) {
  seed();
}

module.exports = seed;
