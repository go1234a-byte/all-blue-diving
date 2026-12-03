import { test } from "node:test";
import assert from "node:assert/strict";
import { parseFlights, localToIso, isoToLocal, dayShift, pickupAt, searchLinks, type TourFlight } from "../src/lib/flights.ts";

test("시간대: 인천 20:35 출발은 UTC 11:35, 세부 00:30 도착은 전날 16:30 UTC", () => {
  assert.equal(localToIso("2027-01-15", "20:35", "Asia/Seoul"), "2027-01-15T11:35:00.000Z");
  assert.equal(localToIso("2027-01-16", "00:30", "Asia/Manila"), "2027-01-15T16:30:00.000Z");
  assert.deepEqual(isoToLocal("2027-01-15T16:30:00.000Z", "Asia/Manila"), { date: "2027-01-16", time: "00:30" });
});

test("붙여넣기: 편명·공항·날짜·시각·다음날 도착", () => {
  const [a] = parseFlights("KE631 인천(ICN) 2027-01-15 20:35 → 세부(CEB) 00:30 +1 T2", 2027);
  assert.equal(a.flight_no, "KE631");
  assert.equal(a.dep_airport, "ICN");
  assert.equal(a.arr_airport, "CEB");
  assert.equal(a.dep_date, "2027-01-15");
  assert.equal(a.arr_date, "2027-01-16");
  assert.equal(a.dep_time, "20:35");
  assert.equal(a.arr_time, "00:30");
  assert.equal(a.terminal_dep, "T2");
});

test("붙여넣기: 한글 공항·월일·오후 표기, 왕복 두 편", () => {
  const r = parseFlights("가는편 7C2405 1월 15일 오후 8:10 인천 출발 세부 도착 11:50\n오는편 7C2406 1월 18일 12:50 세부 → 인천 18:20", 2027);
  assert.equal(r.length, 2);
  assert.equal(r[0].dep_time, "20:10");
  assert.equal(r[0].dep_airport, "ICN");
  assert.equal(r[1].dep_airport, "CEB");
  assert.equal(r[1].dep_date, "2027-01-18");
});

test("픽업 = 가는 편 도착 + 60분, 도착 +1일, 검색 링크 3개", () => {
  const f: TourFlight = {
    id: "1", tour_id: "t", instructor_id: null, direction: "OUTBOUND", airline_code: "KE", airline_name: null, flight_no: "KE631",
    dep_airport: "ICN", arr_airport: "CEB", dep_at: "2027-01-15T11:35:00.000Z", dep_tz: "Asia/Seoul",
    arr_at: "2027-01-15T16:30:00.000Z", arr_tz: "Asia/Manila", terminal_dep: null, terminal_arr: null,
    pickup_buffer_min: 60, status: "SCHEDULED", changed_at: null, last_verified_at: null, note: null,
  };
  assert.equal(dayShift(f), 1);
  assert.equal(pickupAt([f])?.iso, "2027-01-15T17:30:00.000Z");
  assert.equal(searchLinks(f).length, 3);
});
