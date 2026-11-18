-- PO 18/11/2026 — quy tắc điểm v3 (ADR-009: thêm phiên bản, không sửa bản cũ; hiệu lực từ 19/11/2026, không áp dụng ngược).
-- Hộp quà random: thường +5…+10 (70%), khá +11…+20 (24%), hiếm +21…+40 (5,5%), trúng số +50…+100 (0,5%); kỳ vọng 11.02 điểm/ngày.
-- Trần điểm hộp 300/tháng; chuỗi, hạng, dư công giữ như v2. Nội dung = RULES_V3 (features/rewards/engine/rules.ts).
-- Đã có phiên bản hiệu lực đúng ngày này (HR nạp tay) thì bỏ qua.
INSERT INTO "reward_rule_sets" ("id", "version", "effective_from", "config")
SELECT gen_random_uuid(), (SELECT coalesce(max("version"), 0) + 1 FROM "reward_rule_sets"), DATE '2026-11-19', '
{
  "boxTiers": [
    {
      "tier": "COMMON",
      "min": 5,
      "max": 10,
      "weight": 7000
    },
    {
      "tier": "GOOD",
      "min": 11,
      "max": 20,
      "weight": 2400
    },
    {
      "tier": "RARE",
      "min": 21,
      "max": 40,
      "weight": 550
    },
    {
      "tier": "JACKPOT",
      "min": 50,
      "max": 100,
      "weight": 50
    }
  ],
  "monthlyBoxCap": 300,
  "jackpot": {
    "perUser": 1,
    "perCompany": 5
  },
  "overtimeBrackets": [
    {
      "minMinutes": 11,
      "points": 2
    },
    {
      "minMinutes": 31,
      "points": 5
    },
    {
      "minMinutes": 61,
      "points": 8
    },
    {
      "minMinutes": 91,
      "points": 12
    }
  ],
  "overtimeDailyCap": 12,
  "overtimeMonthlyCap": 150,
  "streakMilestones": [
    {
      "days": 5,
      "points": 50
    },
    {
      "days": 10,
      "points": 100
    },
    {
      "days": 15,
      "points": 150
    },
    {
      "days": 20,
      "points": 200
    }
  ],
  "streakCycle": 20,
  "streakStartDays": 3,
  "streakDailyPoints": 10,
  "tiers": {
    "DIAMOND": {
      "minRate": 0.9,
      "maxCorrections": null,
      "points": 200
    },
    "GOLD": {
      "minRate": 0.8,
      "maxCorrections": null,
      "points": 120
    },
    "SILVER": {
      "minRate": 0.7,
      "maxCorrections": null,
      "points": 50
    }
  },
  "tierNoAbsence": false,
  "tierMinDays": 10,
  "firstMonthMinDays": 8,
  "pointValueVnd": 100,
  "totalMonthlyCap": 1500
}
'::jsonb
WHERE NOT EXISTS (SELECT 1 FROM "reward_rule_sets" WHERE "effective_from" = DATE '2026-11-19');
