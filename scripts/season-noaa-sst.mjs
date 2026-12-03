// 시즌 캘린더 수온을 공식 관측값으로 맞춘다.
// 자료: NOAA Coral Reef Watch 월평균 해수면 수온(위성, 5km) — ERDDAP NOAA_DHW_monthly
// 기간: 2016-01 ~ 2025-12 (10년). 달마다 10년 평균을 기준으로, 10년 중 가장 낮은·높은 값을 범위로 쓴다.
// 실행: node scripts/season-noaa-sst.mjs > /tmp/sst.sql   (바다가 아닌 호수·강·동굴·광산은 건너뛴다)
const ERDDAP = "https://coastwatch.pfeg.noaa.gov/erddap/griddap/NOAA_DHW_monthly.csv";

// 다이빙 포인트 바로 앞바다 좌표(육지 칸에 걸리면 조금씩 바다 쪽으로 옮겨 다시 찾는다)
const SITES = {
  jeju: [33.22, 126.56], ulleung: [37.48, 130.92], donghae: [37.9, 128.9], seohae: [36.75, 125.9], namhae: [34.72, 128.45],
  kerama: [26.2, 127.3], okinoerabu: [27.36, 128.53], ishigaki: [24.5, 124.2], miyako: [24.75, 125.25], yonaguni: [24.43, 123.0],
  ogasawara: [27.08, 142.15], "izu-mikomoto": [34.57, 138.94],
  moalboal: [9.95, 123.35], malapascua: [11.33, 124.13], anilao: [13.7, 120.85], "apo-dumaguete": [9.07, 123.27],
  "puerto-galera": [13.53, 120.95], coron: [11.9, 120.15], subic: [14.75, 120.22], boracay: [11.95, 121.9], tubbataha: [8.9, 119.9],
  xiaoliuqiu: [22.33, 120.37], "taiwan-islands": [22.65, 121.45], condao: [8.65, 106.65], tulamben: [-8.28, 115.6],
  komodo: [-8.55, 119.5], "raja-ampat": [-0.5, 130.6], lembeh: [1.45, 125.25], maratua: [2.25, 118.6], sipadan: [4.12, 118.65],
  similan: [8.65, 97.6],
  palau: [7.2, 134.25], chuuk: [7.4, 151.8], fiji: [-17.3, 179.4], "french-polynesia": [-16.1, -145.6], tonga: [-18.7, -174.05],
  kona: [19.6, -156.05], "great-barrier-reef": [-16.7, 146.1], ningaloo: [-22.1, 113.8],
  maldives: [4.2, 73.55], "maldives-baa": [5.17, 73.0], seychelles: [-4.6, 55.5], oman: [23.85, 58.1], "sri-lanka": [6.0, 80.45],
  "red-sea-north": [27.3, 33.95], "red-sea-south": [25.0, 35.0], sudan: [19.7, 37.45],
  "mafia-island": [-7.95, 39.8], mozambique: [-23.85, 35.6], "aliwal-shoal": [-30.27, 30.85],
  malta: [36.0, 14.3], croatia: [43.05, 16.15], "canary-islands": [28.1, -16.8], azores: [37.75, -25.7],
  galapagos: [-0.9, -90.2], "cocos-island": [5.55, -87.05], socorro: [18.8, -110.95], bahamas: [26.8, -79.0],
  bonaire: [12.15, -68.3], cayman: [19.3, -81.4], belize: [17.3, -87.55], "fernando-de-noronha": [-3.85, -32.42],
};

const OFFSETS = [[0, 0], [0.05, 0], [-0.05, 0], [0, 0.05], [0, -0.05], [0.1, 0.1], [-0.1, -0.1], [0.1, -0.1], [-0.1, 0.1], [0.2, 0], [-0.2, 0], [0, 0.2], [0, -0.2], [0.3, 0.3], [-0.3, -0.3]];

async function series(lat, lng) {
  const q = `sea_surface_temperature%5B(2016-01-16):1:(2025-12-16)%5D%5B(${lat}):1:(${lat})%5D%5B(${lng}):1:(${lng})%5D`;
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(`${ERDDAP}?${q}`, { signal: AbortSignal.timeout(90000) });
      if (!r.ok) throw new Error(String(r.status));
      const rows = (await r.text()).trim().split("\n").slice(2).map((l) => l.split(","));
      return rows.map(([t, , , v]) => ({ m: Number(t.slice(5, 7)), v: v === "NaN" ? NaN : Number(v) })).filter((x) => !Number.isNaN(x.v));
    } catch { await new Promise((res) => setTimeout(res, 2000)); }
  }
  return [];
}

const out = ["begin;"];
const report = [];
for (const [slug, [lat, lng]] of Object.entries(SITES)) {
  let s = [], used = null;
  for (const [dy, dx] of OFFSETS) {
    s = await series(+(lat + dy).toFixed(3), +(lng + dx).toFixed(3));
    if (s.length >= 100) { used = [+(lat + dy).toFixed(3), +(lng + dx).toFixed(3)]; break; }
  }
  if (!used) { report.push(`${slug}: 바다 칸을 못 찾음 — 건너뜀`); continue; }
  const months = [];
  for (let m = 1; m <= 12; m++) {
    const v = s.filter((x) => x.m === m).map((x) => x.v);
    const mean = v.reduce((a, b) => a + b, 0) / v.length;
    months.push({ m, lo: Math.min(...v), hi: Math.max(...v), mean, n: v.length });
  }
  for (const x of months) {
    out.push(`update public.season_calendar s set water_temp_min = ${x.lo.toFixed(1)}, water_temp_max = ${x.hi.toFixed(1)}, confidence = 'OFFICIAL', data_source = '수온: NOAA 위성 관측 2016–2025 달 평균의 최저~최고(좌표 ${used[0]}, ${used[1]}) · 평가·시야·설명은 올블루 정리', verified_at = current_date from public.destinations d where d.id = s.destination_id and d.slug = '${slug}' and s.month = ${x.m};`);
  }
  report.push(`${slug}: ${months.map((x) => x.mean.toFixed(1)).join(" ")}`);
}
out.push("commit;");
console.log(out.join("\n"));
console.error(report.join("\n"));
