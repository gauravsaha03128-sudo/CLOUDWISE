// 24-hour traffic templates: requests per second for hours 0..23
const TEMPLATES = {
  "college-erp": {
    label: "College ERP (busy 9am-5pm)",
    curve: [5, 3, 2, 2, 3, 8, 30, 90, 220, 380, 420, 400, 300, 380, 420, 360, 240, 140, 80, 50, 30, 20, 12, 8],
  },
  "food-delivery": {
    label: "Food delivery (lunch + dinner peaks)",
    curve: [20, 10, 5, 3, 3, 5, 15, 40, 70, 90, 180, 360, 420, 260, 120, 90, 110, 200, 330, 450, 480, 380, 200, 80],
  },
  "exam-results": {
    label: "Exam results (one huge spike)",
    curve: [5, 3, 2, 2, 2, 3, 5, 10, 20, 60, 600, 900, 500, 200, 80, 40, 30, 20, 15, 12, 10, 8, 6, 5],
  },
  "steady-api": {
    label: "Steady internal API (flat)",
    curve: Array(24).fill(120),
  },
};
module.exports = { TEMPLATES };
