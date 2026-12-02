// Which paths are test files: *.test.*, *.spec.*, test_*.py, *_test.go, or under tests/ or __tests__/.

export function isTestFile(path: string): boolean {
  const p = path.replace(/\\/g, "/");
  const base = p.slice(p.lastIndexOf("/") + 1);
  return (
    /^.+\.(?:test|spec)\..+$/.test(base) ||
    /^test_.*\.py$/.test(base) ||
    /_test\.go$/.test(base) ||
    /(?:^|\/)(?:tests|__tests__)\//.test(p)
  );
}
