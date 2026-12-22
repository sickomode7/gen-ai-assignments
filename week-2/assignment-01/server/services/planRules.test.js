import test from "node:test";
import assert from "node:assert/strict";
import {getPlanDays} from "./planRules.js";
const now=new Date("2026-12-23T18:30:00Z");
test("counts both UTC calendar dates",()=>assert.equal(getPlanDays("2026-12-27T00:00:00Z",now),5));
test("deadline today is one day",()=>assert.equal(getPlanDays("2026-12-23T00:01:00Z",now),1));
test("rejects a past UTC date",()=>assert.throws(()=>getPlanDays("2026-12-22T23:59:59Z",now),/past/));
test("rejects plans longer than 30 days",()=>assert.throws(()=>getPlanDays("2027-01-22T12:00:00Z",now),/30 days/));
