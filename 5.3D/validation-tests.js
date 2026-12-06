/**
 * SIT725 – 5.3D Validation Tests (MANDATORY TEMPLATE)
 *
 * HOW TO RUN: (Node.js 18+ is required)
 *   1. Start MongoDB
 *   2. Start your server (npm start)
 *   3. node validation-tests.js
 *
 * DO NOT MODIFY:
 *   - Output format (TEST|, SUMMARY|, COVERAGE|)
 *   - test() function signature
 *   - Exit behaviour
 *   - coverageTracker object
 *   - Logging structure
 *
 * YOU MUST:
 *   - Modify makeValidBook() to satisfy your schema rules
 *   - Add sufficient tests to meet coverage requirements
 */

const BASE_URL = process.env.BASE_URL || "http://localhost:3000";
const API_BASE = "/api/books";

// =============================
// INTERNAL STATE (DO NOT MODIFY)
// =============================

const results = [];

const coverageTracker = {
  CREATE_FAIL: 0,
  UPDATE_FAIL: 0,
  TYPE: 0,
  REQUIRED: 0,
  BOUNDARY: 0,
  LENGTH: 0,
  TEMPORAL: 0,
  UNKNOWN_CREATE: 0,
  UNKNOWN_UPDATE: 0,
  IMMUTABLE: 0,
};

// =============================
// OUTPUTS FORMAT (DO NOT MODIFY)
// =============================

function logHeader(uniqueId) {
  console.log("SIT725_VALIDATION_TESTS");
  console.log(`BASE_URL=${BASE_URL}`);
  console.log(`API_BASE=${API_BASE}`);
  console.log(`INFO|Generated uniqueId=${uniqueId}`);
}

function logResult(r) {
  console.log(
    `TEST|${r.id}|${r.name}|${r.method}|${r.path}|expected=${r.expected}|actual=${r.actual}|pass=${r.pass ? "Y" : "N"}`
  );
}

function logSummary() {
  const failed = results.filter(r => !r.pass).length;
  console.log(
    `SUMMARY|pass=${failed === 0 ? "Y" : "N"}|failed=${failed}|total=${results.length}`
  );
  return failed === 0;
}

function logCoverage() {
  console.log(
    `COVERAGE|CREATE_FAIL=${coverageTracker.CREATE_FAIL}` +
    `|UPDATE_FAIL=${coverageTracker.UPDATE_FAIL}` +
    `|TYPE=${coverageTracker.TYPE}` +
    `|REQUIRED=${coverageTracker.REQUIRED}` +
    `|BOUNDARY=${coverageTracker.BOUNDARY}` +
    `|LENGTH=${coverageTracker.LENGTH}` +
    `|TEMPORAL=${coverageTracker.TEMPORAL}` +
    `|UNKNOWN_CREATE=${coverageTracker.UNKNOWN_CREATE}` +
    `|UNKNOWN_UPDATE=${coverageTracker.UNKNOWN_UPDATE}` +
    `|IMMUTABLE=${coverageTracker.IMMUTABLE}`
  );
}

// =============================
// HTTP HELPER
// =============================

async function http(method, path, body) {
  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });

  const text = await res.text();
  return { status: res.status, text };
}

// =============================
// TEST REGISTRATION FUNCTION
// =============================

async function test({ id, name, method, path, expected, body, tags }) {

  const { status } = await http(method, path, body);
  const pass = status === expected;

  const result = { id, name, method, path, expected, actual: status, pass };
  results.push(result);
  logResult(result);

  // treat missing or invalid tags as []
  const safeTags = Array.isArray(tags) ? tags : [];

  safeTags.forEach(tag => {
    if (Object.prototype.hasOwnProperty.call(coverageTracker, tag)) {
      coverageTracker[tag]++;
    }
  });
}

// =============================
// STUDENT MUST MODIFY THESE
// =============================

function makeValidBook(id) {
  return {
    id,
    title: "Valid Book Title",
    author: "Valid Author",
    year: 2020,
    genre: "Other",
    summary: "Valid summary text that satisfies all server-side schema rules.",
    price: "9.99"
  };
}

function makeValidUpdate() {
  return {
    title: "Updated Book Title",
    author: "Updated Author",
    year: 2021,
    genre: "Science Fiction",
    summary: "Updated summary text that satisfies all server-side schema rules.",
    price: "10.50"
  };
}

// =============================
// REQUIRED BASE TESTS (DO NOT REMOVE)
// =============================

async function run() {

  const uniqueId = `b${Date.now()}`;
  const currentYear = new Date().getFullYear();
  let idOffset = 1;
  const nextId = () => `b${Date.now() + (idOffset++)}`;

  logHeader(uniqueId);

  const createPath = API_BASE;
  const updatePath = (id) => `${API_BASE}/${id}`;

  // ---- T01 Valid CREATE ----
  await test({
    id: "T01",
    name: "Valid create",
    method: "POST",
    path: createPath,
    expected: 201,
    body: makeValidBook(uniqueId),
    tags: []
  });

  // ---- T02 Duplicate ID ----
  await test({
    id: "T02",
    name: "Duplicate ID",
    method: "POST",
    path: createPath,
    expected: 409,
    body: makeValidBook(uniqueId),
    tags: ["CREATE_FAIL"]
  });

  // ---- T03 Immutable ID ----
  await test({
    id: "T03",
    name: "Immutable ID on update",
    method: "PUT",
    path: updatePath(uniqueId),
    expected: 400,
    body: { ...makeValidUpdate(), id: "b999" },
    tags: ["UPDATE_FAIL", "IMMUTABLE"]
  });

  // ---- T04 Unknown field CREATE ----
  await test({
    id: "T04",
    name: "Unknown field CREATE",
    method: "POST",
    path: createPath,
    expected: 400,
    body: { ...makeValidBook(nextId()), hack: true },
    tags: ["CREATE_FAIL", "UNKNOWN_CREATE"]
  });

  // ---- T05 Unknown field UPDATE ----
  await test({
    id: "T05",
    name: "Unknown field UPDATE",
    method: "PUT",
    path: updatePath(uniqueId),
    expected: 400,
    body: { ...makeValidUpdate(), hack: true },
    tags: ["UPDATE_FAIL", "UNKNOWN_UPDATE"]
  });

  // =====================================
  // ADDITIONAL VALIDATION COVERAGE TESTS
  // =====================================

  // ---- T06 Valid UPDATE ----
  await test({
    id: "T06",
    name: "Valid update on existing book",
    method: "PUT",
    path: updatePath(uniqueId),
    expected: 200,
    body: makeValidUpdate(),
    tags: []
  });

  // ---- T07 UPDATE non-existent ID (404 Not Found) ----
  await test({
    id: "T07",
    name: "Update non-existent book returns 404",
    method: "PUT",
    path: updatePath("nonexistent-book-9999"),
    expected: 404,
    body: makeValidUpdate(),
    tags: ["UPDATE_FAIL"]
  });

  // ---- T08 Unknown server-controlled field on CREATE (currency) ----
  await test({
    id: "T08",
    name: "Reject non-writable currency field on CREATE",
    method: "POST",
    path: createPath,
    expected: 400,
    body: { ...makeValidBook(nextId()), currency: "USD" },
    tags: ["CREATE_FAIL", "UNKNOWN_CREATE"]
  });

  // ---- T09 Immutable ID supplied with same value on UPDATE ----
  await test({
    id: "T09",
    name: "Reject immutable ID even if unchanged on UPDATE",
    method: "PUT",
    path: updatePath(uniqueId),
    expected: 400,
    body: { ...makeValidUpdate(), id: uniqueId },
    tags: ["UPDATE_FAIL", "IMMUTABLE"]
  });

  // ---- T10 Required: missing id on CREATE ----
  {
    const body = makeValidBook(nextId());
    delete body.id;
    await test({
      id: "T10",
      name: "Missing required id on CREATE",
      method: "POST",
      path: createPath,
      expected: 400,
      body,
      tags: ["CREATE_FAIL", "REQUIRED"]
    });
  }

  // ---- T11 Required: missing title on CREATE ----
  {
    const body = makeValidBook(nextId());
    delete body.title;
    await test({
      id: "T11",
      name: "Missing required title on CREATE",
      method: "POST",
      path: createPath,
      expected: 400,
      body,
      tags: ["CREATE_FAIL", "REQUIRED"]
    });
  }

  // ---- T12 Required: whitespace-only author on CREATE ----
  await test({
    id: "T12",
    name: "Whitespace-only author rejected on CREATE",
    method: "POST",
    path: createPath,
    expected: 400,
    body: { ...makeValidBook(nextId()), author: "    " },
    tags: ["CREATE_FAIL", "REQUIRED"]
  });

  // ---- T13 Required: missing price on CREATE ----
  {
    const body = makeValidBook(nextId());
    delete body.price;
    await test({
      id: "T13",
      name: "Missing required price on CREATE",
      method: "POST",
      path: createPath,
      expected: 400,
      body,
      tags: ["CREATE_FAIL", "REQUIRED"]
    });
  }

  // ---- T14 Required: missing title on UPDATE ----
  {
    const body = makeValidUpdate();
    delete body.title;
    await test({
      id: "T14",
      name: "Missing required title on UPDATE",
      method: "PUT",
      path: updatePath(uniqueId),
      expected: 400,
      body,
      tags: ["UPDATE_FAIL", "REQUIRED"]
    });
  }

  // ---- T15 Required: missing summary on UPDATE ----
  {
    const body = makeValidUpdate();
    delete body.summary;
    await test({
      id: "T15",
      name: "Missing required summary on UPDATE",
      method: "PUT",
      path: updatePath(uniqueId),
      expected: 400,
      body,
      tags: ["UPDATE_FAIL", "REQUIRED"]
    });
  }

  // ---- T16 Type: numeric title on CREATE ----
  await test({
    id: "T16",
    name: "Non-string title rejected on CREATE",
    method: "POST",
    path: createPath,
    expected: 400,
    body: { ...makeValidBook(nextId()), title: 12345 },
    tags: ["CREATE_FAIL", "TYPE"]
  });

  // ---- T17 Type: string year on CREATE ----
  await test({
    id: "T17",
    name: "String year rejected on CREATE",
    method: "POST",
    path: createPath,
    expected: 400,
    body: { ...makeValidBook(nextId()), year: "2020" },
    tags: ["CREATE_FAIL", "TYPE"]
  });

  // ---- T18 Type: fractional float year on CREATE ----
  await test({
    id: "T18",
    name: "Non-integer float year rejected on CREATE",
    method: "POST",
    path: createPath,
    expected: 400,
    body: { ...makeValidBook(nextId()), year: 2020.5 },
    tags: ["CREATE_FAIL", "TYPE"]
  });

  // ---- T19 Type: boolean price on CREATE ----
  await test({
    id: "T19",
    name: "Boolean price rejected on CREATE",
    method: "POST",
    path: createPath,
    expected: 400,
    body: { ...makeValidBook(nextId()), price: true },
    tags: ["CREATE_FAIL", "TYPE"]
  });

  // ---- T20 Type: non-numeric price string on CREATE ----
  await test({
    id: "T20",
    name: "Non-numeric price string rejected on CREATE",
    method: "POST",
    path: createPath,
    expected: 400,
    body: { ...makeValidBook(nextId()), price: "free" },
    tags: ["CREATE_FAIL", "TYPE"]
  });

  // ---- T21 Type: boolean author on UPDATE ----
  await test({
    id: "T21",
    name: "Boolean author rejected on UPDATE",
    method: "PUT",
    path: updatePath(uniqueId),
    expected: 400,
    body: { ...makeValidUpdate(), author: true },
    tags: ["UPDATE_FAIL", "TYPE"]
  });

  // ---- T22 Type: boolean year on UPDATE ----
  await test({
    id: "T22",
    name: "Boolean year rejected on UPDATE",
    method: "PUT",
    path: updatePath(uniqueId),
    expected: 400,
    body: { ...makeValidUpdate(), year: true },
    tags: ["UPDATE_FAIL", "TYPE"]
  });

  // ---- T23 Length: id too short (< 2 chars) on CREATE ----
  await test({
    id: "T23",
    name: "Book id shorter than minimum length on CREATE",
    method: "POST",
    path: createPath,
    expected: 400,
    body: makeValidBook("x"),
    tags: ["CREATE_FAIL", "LENGTH"]
  });

  // ---- T24 Length: id too long (> 32 chars) on CREATE ----
  await test({
    id: "T24",
    name: "Book id exceeding maximum length on CREATE",
    method: "POST",
    path: createPath,
    expected: 400,
    body: makeValidBook("b" + "9".repeat(32)),
    tags: ["CREATE_FAIL", "LENGTH"]
  });

  // ---- T25 Length: title too short (< 2 chars) on CREATE ----
  await test({
    id: "T25",
    name: "Title shorter than minimum length on CREATE",
    method: "POST",
    path: createPath,
    expected: 400,
    body: { ...makeValidBook(nextId()), title: "A" },
    tags: ["CREATE_FAIL", "LENGTH"]
  });

  // ---- T26 Length: title too long (> 150 chars) on CREATE ----
  await test({
    id: "T26",
    name: "Title exceeding maximum length on CREATE",
    method: "POST",
    path: createPath,
    expected: 400,
    body: { ...makeValidBook(nextId()), title: "T".repeat(151) },
    tags: ["CREATE_FAIL", "LENGTH"]
  });

  // ---- T27 Length: author too long (> 100 chars) on CREATE ----
  await test({
    id: "T27",
    name: "Author exceeding maximum length on CREATE",
    method: "POST",
    path: createPath,
    expected: 400,
    body: { ...makeValidBook(nextId()), author: "A".repeat(101) },
    tags: ["CREATE_FAIL", "LENGTH"]
  });

  // ---- T28 Length: summary too short (< 10 chars) on CREATE ----
  await test({
    id: "T28",
    name: "Summary shorter than minimum length on CREATE",
    method: "POST",
    path: createPath,
    expected: 400,
    body: { ...makeValidBook(nextId()), summary: "Too short" },
    tags: ["CREATE_FAIL", "LENGTH"]
  });

  // ---- T29 Length: summary too long (> 1000 chars) on UPDATE ----
  await test({
    id: "T29",
    name: "Summary exceeding maximum length on UPDATE",
    method: "PUT",
    path: updatePath(uniqueId),
    expected: 400,
    body: { ...makeValidUpdate(), summary: "S".repeat(1001) },
    tags: ["UPDATE_FAIL", "LENGTH"]
  });

  // ---- T30 Format: invalid characters in id on CREATE ----
  await test({
    id: "T30",
    name: "Invalid characters in id rejected on CREATE",
    method: "POST",
    path: createPath,
    expected: 400,
    body: makeValidBook("bad id!"),
    tags: ["CREATE_FAIL"]
  });

  // ---- T31 Format: digits in author name on CREATE ----
  await test({
    id: "T31",
    name: "Digits in author name rejected on CREATE",
    method: "POST",
    path: createPath,
    expected: 400,
    body: { ...makeValidBook(nextId()), author: "Author 12345" },
    tags: ["CREATE_FAIL"]
  });

  // ---- T32 Domain enum: unsupported genre on CREATE ----
  await test({
    id: "T32",
    name: "Unsupported genre enum rejected on CREATE",
    method: "POST",
    path: createPath,
    expected: 400,
    body: { ...makeValidBook(nextId()), genre: "Alien Cuisine" },
    tags: ["CREATE_FAIL"]
  });

  // ---- T33 Domain enum: unsupported genre on UPDATE ----
  await test({
    id: "T33",
    name: "Unsupported genre enum rejected on UPDATE",
    method: "PUT",
    path: updatePath(uniqueId),
    expected: 400,
    body: { ...makeValidUpdate(), genre: "Invalid Genre" },
    tags: ["UPDATE_FAIL"]
  });

  // ---- T34 Temporal: future publication year on CREATE ----
  await test({
    id: "T34",
    name: "Future publication year rejected on CREATE",
    method: "POST",
    path: createPath,
    expected: 400,
    body: { ...makeValidBook(nextId()), year: currentYear + 1 },
    tags: ["CREATE_FAIL", "TEMPORAL", "BOUNDARY"]
  });

  // ---- T35 Temporal: future publication year on UPDATE ----
  await test({
    id: "T35",
    name: "Future publication year rejected on UPDATE",
    method: "PUT",
    path: updatePath(uniqueId),
    expected: 400,
    body: { ...makeValidUpdate(), year: currentYear + 1 },
    tags: ["UPDATE_FAIL", "TEMPORAL", "BOUNDARY"]
  });

  // ---- T36 Temporal & Boundary: year below minimum (1449) on CREATE ----
  await test({
    id: "T36",
    name: "Publication year below 1450 rejected on CREATE",
    method: "POST",
    path: createPath,
    expected: 400,
    body: { ...makeValidBook(nextId()), year: 1449 },
    tags: ["CREATE_FAIL", "TEMPORAL", "BOUNDARY"]
  });

  // ---- T37 Temporal & Boundary: year below minimum (1449) on UPDATE ----
  await test({
    id: "T37",
    name: "Publication year below 1450 rejected on UPDATE",
    method: "PUT",
    path: updatePath(uniqueId),
    expected: 400,
    body: { ...makeValidUpdate(), year: 1449 },
    tags: ["UPDATE_FAIL", "TEMPORAL", "BOUNDARY"]
  });

  // ---- T38 Boundary: zero price on CREATE ----
  await test({
    id: "T38",
    name: "Zero AUD price rejected on CREATE",
    method: "POST",
    path: createPath,
    expected: 400,
    body: { ...makeValidBook(nextId()), price: "0.00" },
    tags: ["CREATE_FAIL", "BOUNDARY"]
  });

  // ---- T39 Boundary: negative price on CREATE ----
  await test({
    id: "T39",
    name: "Negative AUD price rejected on CREATE",
    method: "POST",
    path: createPath,
    expected: 400,
    body: { ...makeValidBook(nextId()), price: "-5.00" },
    tags: ["CREATE_FAIL", "BOUNDARY"]
  });

  // ---- T40 Boundary: price above maximum (10000.01) on CREATE ----
  await test({
    id: "T40",
    name: "Price above 10000.00 AUD rejected on CREATE",
    method: "POST",
    path: createPath,
    expected: 400,
    body: { ...makeValidBook(nextId()), price: "10000.01" },
    tags: ["CREATE_FAIL", "BOUNDARY"]
  });

  // ---- T41 Boundary: price with > 2 decimal places on UPDATE ----
  await test({
    id: "T41",
    name: "Price exceeding 2 decimal places rejected on UPDATE",
    method: "PUT",
    path: updatePath(uniqueId),
    expected: 400,
    body: { ...makeValidUpdate(), price: "19.999" },
    tags: ["UPDATE_FAIL", "BOUNDARY"]
  });

  // ---- T42 Boundary (positive): exact lower bounds on UPDATE ----
  await test({
    id: "T42",
    name: "Exact lower bounds (year 1450, price 0.01) accepted on UPDATE",
    method: "PUT",
    path: updatePath(uniqueId),
    expected: 200,
    body: { ...makeValidUpdate(), year: 1450, price: "0.01" },
    tags: ["BOUNDARY", "TEMPORAL"]
  });

  // ---- T43 Boundary (positive): exact upper bounds on UPDATE ----
  await test({
    id: "T43",
    name: "Exact upper bounds (current year, price 10000.00) accepted on UPDATE",
    method: "PUT",
    path: updatePath(uniqueId),
    expected: 200,
    body: { ...makeValidUpdate(), year: currentYear, price: "10000.00" },
    tags: ["BOUNDARY", "TEMPORAL"]
  });

  const pass = logSummary();
  logCoverage();

  process.exit(pass ? 0 : 1);
}

run().catch(err => {
  console.error("ERROR", err);
  process.exit(2);
});
