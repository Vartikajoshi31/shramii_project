const fs = require('fs');
const path = require('path');
const ts = require('typescript');

let totalTests = 0;
let passedTests = 0;
let failedTests = 0;

let currentBeforeEachHooks = [];
const testQueue = [];

global.describe = (suiteName, fn) => {
  console.log(`\nSuite: ${suiteName}`);
  const parentHooks = [...currentBeforeEachHooks];
  fn();
  currentBeforeEachHooks = parentHooks;
};

global.beforeEach = (fn) => {
  currentBeforeEachHooks.push(fn);
};

global.test = (testName, fn) => {
  const hooks = [...currentBeforeEachHooks];
  testQueue.push({ testName, fn, hooks });
};

global.jest = {
  fn: (implementation) => {
    let impl = implementation;
    const mock = (...args) => {
      mock.calls.push(args);
      if (impl) return impl(...args);
    };
    mock.calls = [];
    mock.mockResolvedValue = (val) => {
      impl = () => Promise.resolve(val);
      return mock;
    };
    mock.mockImplementation = (fn) => {
      impl = fn;
      return mock;
    };
    return mock;
  },
};

global.expect = (actual) => ({
  toBe: (expected) => {
    if (actual !== expected) throw new Error(`Expected "${expected}", received "${actual}"`);
  },
  toBeGreaterThan: (expected) => {
    if (actual <= expected) throw new Error(`Expected > ${expected}, received ${actual}`);
  },
  toBeLessThanOrEqual: (expected) => {
    if (actual > expected) throw new Error(`Expected <= ${expected}, received ${actual}`);
  },
  toBeDefined: () => {
    if (actual === undefined) throw new Error(`Expected defined value, received undefined`);
  },
  toHaveBeenCalled: () => {
    if (!actual.calls || actual.calls.length === 0) throw new Error(`Expected function to have been called`);
  },
  toHaveBeenCalledTimes: (count) => {
    if (!actual.calls || actual.calls.length !== count) throw new Error(`Expected calls ${count}, received ${actual.calls?.length}`);
  },
});

const moduleCache = new Map();

function customRequire(modulePath, currentFilePath) {
  if (modulePath.startsWith('.')) {
    const targetDir = path.dirname(currentFilePath);
    let resolved = path.resolve(targetDir, modulePath);

    if (!fs.existsSync(resolved)) {
      if (fs.existsSync(resolved + '.ts')) resolved += '.ts';
      else if (fs.existsSync(resolved + '.tsx')) resolved += '.tsx';
      else if (fs.existsSync(resolved + '/index.ts')) resolved += '/index.ts';
    }

    if (moduleCache.has(resolved)) {
      return moduleCache.get(resolved).exports;
    }

    const code = fs.readFileSync(resolved, 'utf8');
    const compiled = ts.transpileModule(code, {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        jsx: ts.JsxEmit.React,
        esModuleInterop: true,
      },
    });

    const moduleObj = { exports: {} };
    moduleCache.set(resolved, moduleObj);

    const scriptFn = new Function('require', 'exports', 'module', '__filename', '__dirname', compiled.outputText);
    scriptFn(
      (rel) => customRequire(rel, resolved),
      moduleObj.exports,
      moduleObj,
      resolved,
      path.dirname(resolved)
    );

    return moduleObj.exports;
  }

  return require(modulePath);
}

async function runAllTests() {
  console.log('====================================================');
  console.log(' SHRAMII FIELD — JEST UNIT & INTEGRATION TEST SUITE ');
  console.log('====================================================');

  const testFiles = [
    './__tests__/SyncEngine.test.ts',
    './__tests__/LocationService.test.ts',
    './__tests__/OfflinePunchFlow.test.tsx',
  ];

  for (const file of testFiles) {
    currentBeforeEachHooks = [];
    moduleCache.clear();
    customRequire(file, path.resolve(__dirname, 'test-runner.js'));
  }

  for (const item of testQueue) {
    totalTests++;
    try {
      for (const hook of item.hooks) {
        await hook();
      }
      await item.fn();
      passedTests++;
      console.log(`  ✓ ${item.testName}`);
    } catch (err) {
      failedTests++;
      console.error(`  ✕ ${item.testName}`);
      console.error(`    ${err.stack || err}`);
    }
  }

  console.log('\n----------------------------------------------------');
  console.log(`TEST RESULTS: ${passedTests}/${totalTests} PASSED (${failedTests} FAILED)`);
  console.log('----------------------------------------------------');

  if (failedTests > 0) {
    process.exit(1);
  }
}

runAllTests();
