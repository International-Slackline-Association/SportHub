/**
 * Unit tests for the ISA certifications shown on profiles.
 * Run with: pnpm test
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { certificationsToShow, parseCertificationRows } from '../certifications';

const HEADERS = ['', 'ISA ID', 'ISA Email', 'name', 'surname', 'level', 'start date', 'end date'];
const TODAY = '2026-12-31';
const person = { isaId: 'ISA_00000001', email: 'kim@example.org' };

const row = (level: string, { start = '01.01.2025', end = '01.01.2028', email = 'kim@example.org', isaId = '' } = {}) =>
  ['cert_1', isaId, email, 'Kim', 'Example', level, start, end];
const shown = (...rows: string[][]) => certificationsToShow(parseCertificationRows([HEADERS, ...rows]), person, TODAY);

test('Senior A hides the other instructor levels but not Rigger', () => {
  assert.deepEqual(
    shown(
      row('Instructor C'), row('Senior Instructor C'), row('Instructor B'), row('Senior Instructor B'),
      row('Trainee Instructor A'), row('Senior Instructor A'), row('Rigger '),
    ),
    ['RIGGER', 'SENIOR_INSTRUCTOR_A'],
  );
});

test('a senior level hides the instructor level below it', () => {
  assert.deepEqual(shown(row('Instructor C'), row('Senior Instructor C')), ['SENIOR_INSTRUCTOR_C']);
  assert.deepEqual(shown(row('Instructor C'), row('Senior Instructor C'), row('Senior Instructor B')), ['SENIOR_INSTRUCTOR_B']);
});

test('Trainee A does not hide Senior C', () => {
  assert.deepEqual(
    shown(row('Instructor C'), row('Senior Instructor C'), row('Trainee Instructor A')),
    ['TRAINEE_INSTRUCTOR_A', 'SENIOR_INSTRUCTOR_C'],
  );
});

test('an expired or not yet valid Senior A neither shows nor hides anything', () => {
  assert.deepEqual(shown(row('Senior Instructor A', { end: '30.12.2026' }), row('Instructor C')), ['INSTRUCTOR_C']);
  assert.deepEqual(shown(row('Senior Instructor A', { start: '01.01.2027' }), row('Instructor C')), ['INSTRUCTOR_C']);
});

test('a certificate is valid on its first and last day', () => {
  assert.deepEqual(shown(row('Rigger', { start: '31.12.2026', end: '31.12.2026' })), ['RIGGER']);
});

test('a renewed certificate shows once', () => {
  assert.deepEqual(shown(row('Rigger', { end: '01.01.2026' }), row('Rigger'), row('Rigger')), ['RIGGER']);
});

test('rows without a known level or real dates are left out', () => {
  assert.deepEqual(shown(row('Rigger', { end: '' }), row('Rigger', { end: '31.02.2028' }), row('Something else'), []), []);
});

test('matches the email in any case, and only the right person', () => {
  assert.deepEqual(shown(row('Rigger', { email: ' Kim@Example.org ' })), ['RIGGER']);
  assert.deepEqual(shown(row('Rigger', { email: 'sam@example.org' })), []);
});

test('an ISA id in the sheet wins over the email', () => {
  assert.deepEqual(shown(row('Rigger', { isaId: 'isa_00000001', email: 'old@example.org' })), ['RIGGER']);
  assert.deepEqual(shown(row('Rigger', { isaId: 'ISA_00000002' })), []);
});

test('an account without an email does not match rows without one', () => {
  const rows = parseCertificationRows([HEADERS, row('Rigger', { email: '' }), row('Rigger')]);
  assert.deepEqual(certificationsToShow(rows, { isaId: 'ISA_00000001' }, TODAY), []);
});
