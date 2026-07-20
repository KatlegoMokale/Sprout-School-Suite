import fs from "fs";
import path from "path";
import mongoose from "mongoose";

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;

  for (const line of fs.readFileSync(filePath, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const separatorIndex = trimmed.indexOf("=");
    if (separatorIndex === -1) continue;

    const key = trimmed.slice(0, separatorIndex).trim();
    let value = trimmed.slice(separatorIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = value;
  }
}

async function run() {
  const cwd = process.cwd();
  loadEnvFile(path.join(cwd, ".env.local"));
  loadEnvFile(path.join(cwd, ".env"));

  if (!process.env.MONGODB_URI) throw new Error("MONGODB_URI is required.");

  await mongoose.connect(process.env.MONGODB_URI, { bufferCommands: false });
  const database = mongoose.connection.db;
  const registrations = await database.collection("studentfees").find({}).toArray();
  const plans = await database.collection("schoolfees").find({}).toArray();
  const planYearById = new Map(plans.map((plan) => [plan._id.toString(), Number(plan.year)]));

  const backupDirectory = path.join(cwd, "backups", "registration-year-migration");
  fs.mkdirSync(backupDirectory, { recursive: true });
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  const backupPath = path.join(backupDirectory, `studentfees-${timestamp}.json`);
  fs.writeFileSync(backupPath, JSON.stringify(registrations, null, 2));

  const operations = registrations.flatMap((registration) => {
    const planYear = planYearById.get(String(registration.schoolFeesRegId));
    const fallbackYear = Number(String(registration.endDate || registration.startDate).slice(0, 4));
    const registrationYear = planYear || fallbackYear;
    if (!Number.isInteger(registrationYear)) return [];

    const hasTimezoneShift = registration.endDate === `${registrationYear}-12-30`;
    const yearNeedsUpdate = registration.registrationYear !== registrationYear;
    if (!yearNeedsUpdate && !hasTimezoneShift) return [];

    const update = { registrationYear };

    if (hasTimezoneShift) {
      const shiftedStart = new Date(`${registration.startDate}T12:00:00Z`);
      shiftedStart.setUTCDate(shiftedStart.getUTCDate() + 1);
      update.startDate = shiftedStart.toISOString().slice(0, 10);
      update.endDate = `${registrationYear}-12-31`;
    }

    return [{
      updateOne: {
        filter: { _id: registration._id },
        update: { $set: update },
      },
    }];
  });

  const shouldApply = process.argv.includes("--apply");
  if (shouldApply && operations.length > 0) {
    const result = await database.collection("studentfees").bulkWrite(operations);
    console.log(`Updated ${result.modifiedCount} registration record(s).`);
  } else {
    console.log(`Dry run: ${operations.length} registration record(s) are ready to update.`);
  }

  console.log(`Backup: ${backupPath}`);
  await mongoose.disconnect();
}

run().catch(async (error) => {
  console.error(error instanceof Error ? error.message : error);
  await mongoose.disconnect().catch(() => undefined);
  process.exit(1);
});
