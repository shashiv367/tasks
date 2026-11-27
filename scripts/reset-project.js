#!/usr/bin/env node

/**
 * Resets the project to a blank Expo Router /src/app structure.
 * Optionally moves existing /src and /scripts directories into /example.
 * Safe to remove from package.json after running.
 */

const fs = require("fs");
const path = require("path");
const readline = require("readline");

const ROOT = process.cwd();
const OLD_DIRS = ["src", "scripts"];
const EXAMPLE_DIR = "example";
const NEW_APP_DIR = path.join("src", "app");

const INDEX_CONTENT = `import { Text, View, StyleSheet } from "react-native";

export default function Index() {
  return (
    <View style={styles.container}>
      <Text>Edit src/app/index.tsx to edit this screen.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
});
`;

const LAYOUT_CONTENT = `import { Stack } from "expo-router";

export default function RootLayout() {
  return <Stack />;
}
`;

async function pathExists(targetPath) {
  try {
    await fs.promises.access(targetPath);
    return true;
  } catch {
    return false;
  }
}

async function moveOrReplaceDir(sourcePath, destPath) {
  // Prevent collisions if an earlier reset already created destPath
  if (await pathExists(destPath)) {
    await fs.promises.rm(destPath, { recursive: true, force: true });
  }
  await fs.promises.rename(sourcePath, destPath);
}

function askYesNo(question) {
  return new Promise((resolve, reject) => {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
    });

    let settled = false;
    const finish = (fn, value) => {
      if (!settled) {
        settled = true;
        rl.close();
        fn(value);
      }
    };

    rl.on("SIGINT", () => {
      console.log("\n⚠️  Reset cancelled.");
      finish(reject, new Error("Operation cancelled by user"));
    });

    rl.question(question, (answer) => {
      const normalized = answer.trim().toLowerCase();
      if (normalized === "" || normalized === "y" || normalized === "yes") {
        finish(resolve, "y");
      } else if (normalized === "n" || normalized === "no") {
        finish(resolve, "n");
      } else {
        finish(reject, new Error("Invalid input. Please enter 'Y' or 'N'."));
      }
    });
  });
}

async function resetProject() {
  const packageJsonPath = path.join(ROOT, "package.json");
  if (!(await pathExists(packageJsonPath))) {
    throw new Error(
      `No package.json found in ${ROOT}. Run this script from your project root.`
    );
  }

  const shouldBackup =
    (await askYesNo(
      "Do you want to move existing files to /example instead of deleting them? (Y/n): "
    )) === "y";

  const exampleDirPath = path.join(ROOT, EXAMPLE_DIR);

  if (shouldBackup) {
    await fs.promises.mkdir(exampleDirPath, { recursive: true });
    console.log(`📁 /${EXAMPLE_DIR} directory ready.`);
  }

  for (const dir of OLD_DIRS) {
    const oldDirPath = path.join(ROOT, dir);
    if (await pathExists(oldDirPath)) {
      if (shouldBackup) {
        const destDirPath = path.join(exampleDirPath, dir);
        await moveOrReplaceDir(oldDirPath, destDirPath);
        console.log(`➡️  /${dir} moved to /${EXAMPLE_DIR}/${dir}.`);
      } else {
        await fs.promises.rm(oldDirPath, { recursive: true, force: true });
        console.log(`❌ /${dir} deleted.`);
      }
    } else {
      console.log(`⏭️  /${dir} does not exist, skipping.`);
    }
  }

  const newAppDirPath = path.join(ROOT, NEW_APP_DIR);
  await fs.promises.mkdir(newAppDirPath, { recursive: true });
  console.log("\n📁 New /src/app directory created.");

  await fs.promises.writeFile(
    path.join(newAppDirPath, "index.tsx"),
    INDEX_CONTENT,
    "utf8"
  );
  console.log("📄 src/app/index.tsx created.");

  await fs.promises.writeFile(
    path.join(newAppDirPath, "_layout.tsx"),
    LAYOUT_CONTENT,
    "utf8"
  );
  console.log("📄 src/app/_layout.tsx created.");

  console.log("\n✅ Project reset complete. Next steps:");
  console.log("1. Run `npx expo start` to start a development server.");
  console.log("2. Edit src/app/index.tsx to edit the main screen.");
  console.log(
    "3. Put application code in /src; keep only screens and layout files in /src/app."
  );
  if (shouldBackup) {
    console.log(
      `4. Delete /${EXAMPLE_DIR} once you no longer need the reference files.`
    );
  }
}

resetProject().catch((error) => {
  console.error(`❌ ${error.message}`);
  process.exitCode = 1;
});
