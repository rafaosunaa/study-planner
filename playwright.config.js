export default {
  testDir: "tests",
  testMatch: "**/*.spec.mjs",
  use: { baseURL: process.env.SITE || "http://127.0.0.1:4173/study-planner/" },
  webServer: process.env.SITE
    ? undefined
    : {
        command: "npm run preview",
        url: "http://127.0.0.1:4173/study-planner/",
      },
};
