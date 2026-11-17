-- PO 17/11/2026 — quy tắc điểm v2 (ADR-009: thêm phiên bản, không sửa bản cũ; hiệu lực từ 18/11/2026, không áp dụng ngược).
-- Chuỗi 🔥: từ ngày đúng giờ liên tiếp thứ 3 mỗi ngày +10; thưởng mốc 5/10/15/20 = 50/100/150/200, lặp mỗi 20 ngày (≈ 680/vòng).
-- Chuyên cần tháng: chỉ xét % đúng giờ — 💎 ≥ 90%, 🥇 ≥ 80%, 🥈 ≥ 70%; bỏ "không vắng" và giới hạn bù công.
-- Nội dung = DEFAULT_RULES (features/rewards/engine/rules.ts); tests/rewards.db.test.ts đối chiếu.
-- Đã có phiên bản hiệu lực đúng ngày này (Admin nạp tay) thì bỏ qua.
INSERT INTO "reward_rule_sets" ("id", "version", "effective_from", "config")
SELECT gen_random_uuid(), (SELECT coalesce(max("version"), 0) + 1 FROM "reward_rule_sets"), DATE '2026-11-18', '
{
  "boxTiers": [
    {
      "tier": "COMMON",
      "min": 2,
      "max": 4,
      "weight": 7000
    },
    {
      "tier": "GOOD",
      "min": 5,
      "max": 8,
      "weight": 2500
    },
    {
      "tier": "RARE",
      "min": 10,
      "max": 15,
      "weight": 450
    },
    {
      "tier": "JACKPOT",
      "min": 50,
      "max": 50,
      "weight": 50
    }
  ],
  "monthlyBoxCap": 150,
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
WHERE NOT EXISTS (SELECT 1 FROM "reward_rule_sets" WHERE "effective_from" = DATE '2026-11-18');
