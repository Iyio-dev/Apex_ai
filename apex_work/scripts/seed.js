import fs from 'node:fs/promises';

const args = new Set(process.argv.slice(2));
const apply = args.has('--apply');
const allowProvisional = args.has('--allow-provisional');
const modelCheck = args.has('--model-check');

const normalize = value =>
  String(value ?? '').trim().toLowerCase().replace(/\s+/g, ' ');

const hasText = value =>
  typeof value === 'string' && value.trim().length > 0;

const unique = values => [...new Set(values)];

const protectedSubject = record =>
  ['mathematics', 'physics', 'chemistry'].includes(
    normalize(record.subject)
  );

const primary = record =>
  record.description.startsWith('PRIMARY DOCUMENT REVIEW');

const provisional = record =>
  record.description.startsWith('PROVISIONAL');

function requireObjectives(items, label) {
  if (
    !Array.isArray(items) ||
    !items.length ||
    !items.every(hasText)
  ) {
    throw new Error(`Missing or invalid objectives: ${label}`);
  }
}

function validate(records) {
  if (!Array.isArray(records) || !records.length) {
    throw new Error('Expected a nonempty syllabus array.');
  }

  const subjects = new Set();
  let topics = 0;
  let subtopics = 0;

  for (const record of records) {
    if (
      record.programme !== 'JUPEB' ||
      !hasText(record.subject) ||
      !hasText(record.description) ||
      !(protectedSubject(record) ||
        primary(record) ||
        provisional(record))
    ) {
      throw new Error('Invalid programme, subject or source status.');
    }

    const key = normalize(record.subject);

    if (subjects.has(key)) {
      throw new Error(`Duplicate subject: ${record.subject}`);
    }

    subjects.add(key);

    if (protectedSubject(record)) {
      topics += record.topics.length;

      subtopics += record.topics.reduce(
        (sum, topic) => sum + (topic.subtopics?.length ?? 0),
        0
      );

      continue;
    }

    const groups = new Set();
    const seen = new Set();

    if (!Array.isArray(record.topics) || !record.topics.length) {
      throw new Error(`Empty subject: ${record.subject}`);
    }

    for (const topic of record.topics) {
      const group = /^\w+\s+00([1-4])(?:[AB])?$/.exec(
        topic.courseCode
      );

      const label =
        `${record.subject} / ${topic.courseCode} / ${topic.name}`;

      if (
        !group ||
        !hasText(topic.name) ||
        !hasText(topic.courseTitle) ||
        !hasText(topic.description) ||
        !hasText(topic.difficulty) ||
        !Number.isFinite(topic.estimatedHours) ||
        topic.estimatedHours <= 0
      ) {
        throw new Error(`Invalid topic: ${label}`);
      }

      groups.add(group[1]);

      const topicKey =
        `${normalize(topic.courseCode)}:${normalize(topic.name)}`;

      if (seen.has(topicKey)) {
        throw new Error(`Duplicate topic: ${label}`);
      }

      seen.add(topicKey);
      requireObjectives(topic.objectives, label);

      if (
        !Array.isArray(topic.subtopics) ||
        !topic.subtopics.length
      ) {
        throw new Error(`No subtopics: ${label}`);
      }

      const subSeen = new Set();

      for (const subtopic of topic.subtopics) {
        if (
          !hasText(subtopic.name) ||
          !hasText(subtopic.description)
        ) {
          throw new Error(`Invalid subtopic: ${label}`);
        }

        const subKey = normalize(subtopic.name);

        if (subSeen.has(subKey)) {
          throw new Error(
            `Duplicate subtopic: ${label} / ${subtopic.name}`
          );
        }

        subSeen.add(subKey);

        requireObjectives(
          subtopic.objectives,
          `${label} / ${subtopic.name}`
        );

        subtopics++;
      }

      topics++;
    }

    if (groups.size !== 4) {
      throw new Error(
        `Missing course group 001–004: ${record.subject}`
      );
    }
  }

  console.log(
    `Validated ${subjects.size} subjects, ` +
    `${topics} topics, ${subtopics} subtopics.`
  );
}

function merge(existing, incoming) {
  let added = 0;
  let updated = 0;
  let conflicts = 0;

  const matched = new Set();

  for (const topic of incoming.topics) {
    const named = existing.topics.filter(
      old => normalize(old.name) === normalize(topic.name)
    );

    const exact = named.filter(
      old =>
        normalize(old.courseCode) ===
        normalize(topic.courseCode)
    );

    const legacy = named.filter(
      old => !hasText(old.courseCode)
    );

    const incomingNames = incoming.topics.filter(
      other => normalize(other.name) === normalize(topic.name)
    );

    if (
      exact.length > 1 ||
      (
        !exact.length &&
        legacy.length &&
        (legacy.length > 1 || incomingNames.length > 1)
      ) ||
      (
        !exact.length &&
        !legacy.length &&
        named.length &&
        incomingNames.length === 1
      )
    ) {
      conflicts++;

      console.warn(
        `Unresolved topic: ${incoming.subject} / ` +
        `${topic.courseCode} / ${topic.name}.`
      );

      continue;
    }

    const old = exact[0] || legacy[0];

    if (!old) {
      existing.topics.push(topic);

      matched.add(
        String(existing.topics[existing.topics.length - 1]._id)
      );

      added++;
      continue;
    }

    matched.add(String(old._id));

    old.courseCode = topic.courseCode;
    old.courseTitle = topic.courseTitle;
    old.description = topic.description;
    old.objectives = unique(topic.objectives);

    for (const subtopic of topic.subtopics) {
      const matches = old.subtopics.filter(
        item =>
          normalize(item.name) === normalize(subtopic.name)
      );

      if (matches.length > 1) {
        conflicts++;

        console.warn(
          `Duplicate existing subtopic: ` +
          `${topic.name} / ${subtopic.name}`
        );

        continue;
      }

      if (!matches.length) {
        old.subtopics.push(subtopic);
      } else {
        matches[0].description = subtopic.description;
        matches[0].objectives = unique(subtopic.objectives);
      }
    }

    updated++;
  }

  const unmatched = existing.topics
    .filter(topic => !matched.has(String(topic._id)))
    .map(
      topic =>
        `${topic.courseCode || '(no code)'} / ${topic.name}`
    );

  if (!conflicts && !unmatched.length) {
    existing.description = incoming.description;
  }

  if (unmatched.length) {
    console.warn(
      `Retained legacy topics in ${incoming.subject}: ` +
      unmatched.join('; ')
    );
  }

  return {
    added,
    updated,
    conflicts,
    retained: unmatched.length
  };
}

async function main() {
  const records = JSON.parse(
    await fs.readFile(
      new URL('./seed.json', import.meta.url),
      'utf8'
    )
  );

  validate(records);

  const selected = records.filter(
    record =>
      !protectedSubject(record) &&
      (
        primary(record) ||
        (allowProvisional && provisional(record))
      )
  );

  console.log(
    `Protected subjects: ` +
    records.filter(protectedSubject).length
  );

  console.log(
    `Selected subjects: ${selected.map(r => r.subject).join(', ')}`
  );

  if (allowProvisional) {
    console.warn(
      'Provisional syllabuses are not officially verified. ' +
      'Use only an isolated review database.'
    );
  }

  if (!apply && !modelCheck) {
    console.log('Offline validation complete. No database changes.');
    return;
  }

  if (!selected.length) {
    console.log('No eligible subjects for import.');
    console.log('Mathematics, Physics and Chemistry are protected.');
    return;
  }

  const { default: Syllabus } = await import(
    '../src/models/Syllabus.js'
  );

  for (const record of selected) {
    const doc = new Syllabus(record);

    await doc.validate();

    if (
      doc.topics.length !== record.topics.length ||
      doc.topics.some(
        topic =>
          !topic.courseCode ||
          !topic.objectives?.length ||
          !topic.subtopics?.length ||
          topic.subtopics.some(sub => !sub.objectives?.length)
      )
    ) {
      throw new Error(
        `Syllabus model discarded curriculum fields: ${record.subject}`
      );
    }
  }

  console.log('Syllabus model validation passed.');

  if (!apply) return;

  const { default: dotenv } = await import('dotenv');
  const { default: mongoose } = await import('mongoose');

  dotenv.config();

  if (!process.env.MONGODB_URI) {
    throw new Error('MONGODB_URI is missing from .env');
  }

  try {
    await mongoose.connect(process.env.MONGODB_URI);

    console.log(`Connected to: ${mongoose.connection.name}`);

    await Syllabus.init();

    let unresolved = 0;
    const plans = [];

    for (const record of selected) {
      const found = (
        await Syllabus.find({
          subject: record.subject
        }).collation({
          locale: 'en',
          strength: 2
        })
      ).filter(
        subject => /\bjupeb\b/i.test(String(subject.programme))
      );

      if (found.length > 1) {
        throw new Error(
          `Multiple JUPEB documents for ${record.subject}.`
        );
      }

      if (!found.length) {
        plans.push({
          record,
          doc: new Syllabus(record),
          stats: null
        });
      } else {
        const stats = merge(found[0], record);

        unresolved += stats.conflicts + stats.retained;

        plans.push({
          record,
          doc: found[0],
          stats
        });
      }
    }

    for (const plan of plans) {
      await plan.doc.validate();
    }

    for (const plan of plans) {
      await plan.doc.save();

      console.log(
        `${plan.stats ? 'Merged' : 'Inserted'}: ` +
        `${plan.record.subject}`,
        plan.stats ?? ''
      );
    }

    console.log(`Unresolved legacy items: ${unresolved}`);

    if (unresolved) process.exitCode = 2;
  } finally {
    await mongoose.disconnect();
  }
}

main().catch(error => {
  console.error('Seed failed:', error.message);
  process.exitCode = 1;
});