if (
  process.env.DB_NAME !== "aaram_test" ||
  !process.env.PGOPTIONS?.includes("search_path=aaram_test_")
) {
  throw new Error("Refusing to run tests outside the test database");
}
