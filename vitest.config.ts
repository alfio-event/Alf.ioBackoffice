import {fileURLToPath} from "node:url";
import {defineConfig} from "vitest/config";

// Unit tests for pure TypeScript logic only: nothing here runs inside NativeScript,
// so specs must not import @nativescript/* modules.
export default defineConfig({
    test: {
        include: ["src/**/*.spec.ts"],
        environment: "node",
    },
    resolve: {
        alias: {"~": fileURLToPath(new URL("./src", import.meta.url))},
    },
});
