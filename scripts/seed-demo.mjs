import crypto from "crypto";
import fs from "fs";
import mongoose from "mongoose";
import path from "path";

const DEFAULT_PERMISSIONS = [
  "users:manage",
  "students:write",
  "fees:write",
  "finance:write",
];

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;

  const content = fs.readFileSync(filePath, "utf8");
  const lines = content.split(/\r?\n/);

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;

    const eqIndex = trimmed.indexOf("=");
    if (eqIndex === -1) continue;

    const key = trimmed.slice(0, eqIndex).trim();
    let value = trimmed.slice(eqIndex + 1).trim();

    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    if (!process.env[key]) {
      process.env[key] = value;
    }
  }
}

function parseArgs(argv) {
  return {
    reset: argv.includes("--reset"),
  };
}

function createModels() {
  const guardianSchema = new mongoose.Schema(
    {
      relationship: { type: String },
      firstName: { type: String },
      surname: { type: String },
      email: { type: String },
      phoneNumber: { type: String },
      idNumber: { type: String },
      gender: { type: String },
      dateOfBirth: { type: String },
      address1: { type: String },
      city: { type: String },
      province: { type: String },
      postalCode: { type: String },
      occupation: { type: String },
      workNumber: { type: String },
    },
    { _id: false }
  );

  const userSchema = new mongoose.Schema(
    {
      firstName: String,
      secondName: String,
      surname: String,
      dateOfBirth: String,
      idNumber: String,
      address1: String,
      address2: String,
      city: String,
      province: String,
      postalCode: String,
      contact: String,
      email: { type: String, required: true, unique: true, lowercase: true, trim: true },
      password: { type: String, required: true },
      fullName: { type: String, required: true, trim: true },
      role: {
        type: String,
        enum: ["admin", "manager", "teacher", "accountant"],
        default: "teacher",
      },
      permissions: { type: [String], default: [] },
      isActive: { type: Boolean, default: true },
      profileImage: String,
      jobTitle: String,
      department: String,
      bio: String,
    },
    { timestamps: true }
  );

  const staffSchema = new mongoose.Schema(
    {
      firstName: { type: String, required: true, minlength: 3 },
      secondName: String,
      surname: { type: String, required: true, minlength: 3 },
      address1: { type: String, required: true, minlength: 3, maxlength: 150 },
      dateOfBirth: { type: String, required: true },
      idNumber: { type: String, required: true, minlength: 13, maxlength: 13 },
      gender: { type: String, required: true },
      email: { type: String, required: true, unique: true },
      contact: { type: String, required: true, minlength: 10, maxlength: 10 },
      position: { type: String, required: true },
      startDate: { type: String, required: true },
    },
    { timestamps: true }
  );

  const classSchema = new mongoose.Schema(
    {
      name: { type: String, required: true, minlength: 3 },
      ageStart: { type: Number, required: true, min: 0, max: 12 },
      ageEnd: { type: Number, required: true, min: 0, max: 12 },
      ageUnit: { type: String, enum: ["months", "years"], required: true },
      teacherId: { type: String, required: true },
      teacherName: { type: String, required: true },
      monthlyFee: { type: Number, required: true, min: 0 },
    },
    { timestamps: true }
  );

  const parentSchema = new mongoose.Schema(
    {
      firstName: { type: String, required: true, minlength: 3 },
      surname: { type: String, required: true, minlength: 3 },
      address1: { type: String, required: true, minlength: 3, maxlength: 150 },
      dateOfBirth: { type: String, required: true },
      gender: { type: String, required: true },
      idNumber: { type: String, required: true, minlength: 13, maxlength: 13 },
      occupation: String,
      contactNumber: { type: String, required: true, minlength: 10, maxlength: 10 },
      email: { type: String, required: true, unique: true },
      workNumber: String,
    },
    { timestamps: true }
  );

  const studentSchema = new mongoose.Schema(
    {
      firstName: { type: String, required: true },
      secondName: String,
      surname: { type: String, required: true },
      dateOfBirth: { type: String, required: true },
      age: String,
      gender: { type: String, required: true },
      address1: { type: String, required: true },
      city: String,
      province: String,
      postalCode: String,
      homeLanguage: { type: String, required: true },
      allergies: String,
      medicalAidNumber: String,
      medicalAidScheme: String,
      studentClass: { type: String, required: true },
      studentStatus: {
        type: String,
        enum: ["active", "non-active"],
        default: "active",
      },
      linkedStudentIds: [{ type: String }],
      balance: { type: Number, default: 0 },
      lastPaid: String,
      guardian1: { type: guardianSchema, required: true },
      guardian2: { type: guardianSchema },
    },
    { timestamps: true }
  );

  const schoolFeesSchema = new mongoose.Schema(
    {
      year: { type: Number, required: true },
      registrationFee: { type: Number, required: true },
      ageStart: { type: Number, required: true, min: 0, max: 12 },
      ageEnd: { type: Number, required: true, min: 0, max: 12 },
      ageUnit: { type: String, enum: ["months", "years"], required: true },
      monthlyFee: { type: Number, required: true },
      yearlyFee: { type: Number, required: true },
      siblingDiscountType: {
        type: String,
        enum: ["percentage", "amount-per-child"],
        default: "percentage",
        required: true,
      },
      siblingDiscountPrice: { type: Number, required: true },
    },
    { timestamps: true }
  );

  const studentFeesSchema = new mongoose.Schema(
    {
      studentId: { type: String, required: true, index: true },
      schoolFeesRegId: { type: String, required: true, index: true },
      startDate: { type: String, required: true },
      endDate: { type: String, required: true },
      fees: { type: Number, required: true },
      totalFees: { type: Number, required: true },
      paidAmount: Number,
      balance: { type: Number, required: true },
      paymentFrequency: {
        type: String,
        enum: ["monthly", "quarterly", "yearly"],
        required: true,
      },
      paymentDate: { type: Number, required: true },
      discountType: {
        type: String,
        enum: ["none", "percentage", "amount"],
        default: "none",
      },
      discountValue: { type: Number, default: 0 },
      fullExemption: { type: Boolean, default: false },
      exemptedMonths: { type: [String], default: [] },
      competitionWinner: { type: Boolean, default: false },
      competitionTitle: { type: String, default: "" },
      registrationNotes: { type: String, default: "" },
    },
    { timestamps: true }
  );

  const paymentSchema = new mongoose.Schema(
    {
      studentId: { type: String, required: true, index: true },
      firstName: { type: String, required: true },
      surname: { type: String, required: true },
      amount: { type: Number, required: true, min: 1 },
      paymentMethod: { type: String, required: true },
      paymentDate: { type: String, required: true },
      transactionType: { type: String, required: true },
    },
    { timestamps: true }
  );

  const feeTransactionSchema = new mongoose.Schema(
    {
      studentId: { type: String, required: true, index: true },
      amount: { type: Number, required: true },
      paymentMethod: { type: String, required: true },
      paymentDate: { type: String, required: true },
      feeType: {
        type: String,
        enum: ["registration", "re-registration", "school-fees"],
        required: true,
      },
    },
    { timestamps: true }
  );

  const staffSalarySchema = new mongoose.Schema(
    {
      staffId: { type: String, required: true, index: true },
      baseSalary: { type: Number, required: true, min: 0 },
      bonuses: { type: Number, required: true, min: 0 },
      deductions: { type: Number, required: true, min: 0 },
      paymentDate: { type: String, required: true },
      staffStatus: {
        type: String,
        enum: ["Active", "Non-Active"],
        required: true,
      },
    },
    { timestamps: true }
  );

  const grocerySchema = new mongoose.Schema(
    {
      summery: { type: String, required: true, minlength: 3 },
      totalPaid: { type: Number, required: true, min: 1 },
      store: { type: String, required: true, minlength: 3 },
      date: { type: String, required: true },
    },
    { timestamps: true }
  );

  const pettyCashSchema = new mongoose.Schema(
    {
      itemName: { type: String, required: true, minlength: 3 },
      quantity: { type: Number, required: true, min: 1 },
      price: { type: Number, required: true, min: 1 },
      store: { type: String, required: true, minlength: 3 },
      category: { type: String, required: true, minlength: 3 },
      date: { type: String, required: true },
    },
    { timestamps: true }
  );

  const eventSchema = new mongoose.Schema(
    {
      eventName: { type: String, required: true, minlength: 3 },
      amount: { type: Number, required: true, min: 1 },
      description: { type: String, required: true, minlength: 3 },
      date: { type: String, required: true },
    },
    { timestamps: true }
  );

  const eventTransactionSchema = new mongoose.Schema(
    {
      eventId: { type: String, required: true, index: true },
      eventName: { type: String, required: true },
      childId: { type: String, required: true, index: true },
      childName: { type: String, required: true },
      amount: { type: Number, required: true, min: 1 },
      datePaid: { type: String, required: true },
      quantity: { type: Number, required: true, min: 1 },
      paymentStatus: {
        type: String,
        enum: ["paid", "pending", "overdue"],
        default: "pending",
      },
    },
    { timestamps: true }
  );

  return {
    User: mongoose.models.User || mongoose.model("User", userSchema),
    Staff: mongoose.models.Staff || mongoose.model("Staff", staffSchema),
    Class: mongoose.models.Class || mongoose.model("Class", classSchema),
    Parent: mongoose.models.Parent || mongoose.model("Parent", parentSchema),
    Student: mongoose.models.Student || mongoose.model("Student", studentSchema),
    SchoolFees:
      mongoose.models.SchoolFees || mongoose.model("SchoolFees", schoolFeesSchema),
    StudentFees:
      mongoose.models.StudentFees || mongoose.model("StudentFees", studentFeesSchema),
    Payment: mongoose.models.Payment || mongoose.model("Payment", paymentSchema),
    FeeTransaction:
      mongoose.models.FeeTransaction ||
      mongoose.model("FeeTransaction", feeTransactionSchema),
    StaffSalary:
      mongoose.models.StaffSalary || mongoose.model("StaffSalary", staffSalarySchema),
    Grocery: mongoose.models.Grocery || mongoose.model("Grocery", grocerySchema),
    PettyCash:
      mongoose.models.PettyCash || mongoose.model("PettyCash", pettyCashSchema),
    Event: mongoose.models.Event || mongoose.model("Event", eventSchema),
    EventTransaction:
      mongoose.models.EventTransaction ||
      mongoose.model("EventTransaction", eventTransactionSchema),
  };
}

async function resetCollections(models) {
  const orderedModels = [
    models.EventTransaction,
    models.Payment,
    models.FeeTransaction,
    models.StudentFees,
    models.StaffSalary,
    models.Student,
    models.Parent,
    models.Class,
    models.Staff,
    models.SchoolFees,
    models.Grocery,
    models.PettyCash,
    models.Event,
    models.User,
  ];

  for (const model of orderedModels) {
    await model.deleteMany({});
  }
}

async function upsertMany(model, entries, getFilter) {
  for (const entry of entries) {
    await model.updateOne(getFilter(entry), { $set: entry }, { upsert: true });
  }
}

function getNameMap(docs, keyBuilder) {
  return new Map(docs.map((doc) => [keyBuilder(doc), doc]));
}

async function run() {
  const cwd = process.cwd();
  loadEnvFile(path.join(cwd, ".env.local"));
  loadEnvFile(path.join(cwd, ".env"));

  const { reset } = parseArgs(process.argv.slice(2));
  const mongoUri = process.env.MONGODB_URI;
  const adminEmail =
    process.env.DEMO_ADMIN_EMAIL ||
    process.env.ADMIN_EMAIL ||
    "demo.admin@sproutschoolsuite.local";
  const adminPassword =
    process.env.DEMO_ADMIN_PASSWORD ||
    process.env.ADMIN_PASSWORD ||
    "DemoPass123!";
  const adminFullName =
    process.env.DEMO_ADMIN_FULL_NAME ||
    process.env.ADMIN_FULL_NAME ||
    "Nandi Mokoena";

  if (!mongoUri) {
    throw new Error("MONGODB_URI is required.");
  }

  await mongoose.connect(mongoUri, { bufferCommands: false });
  const models = createModels();

  if (reset) {
    await resetCollections(models);
  }

  const users = [
    {
      firstName: "Nandi",
      surname: "Mokoena",
      fullName: adminFullName,
      email: adminEmail.toLowerCase().trim(),
      password: hashPassword(adminPassword),
      role: "admin",
      permissions: DEFAULT_PERMISSIONS,
      isActive: true,
      contact: "0712345000",
      address1: "12 Acacia Avenue, Vanderbijlpark",
      city: "Vanderbijlpark",
      province: "Gauteng",
      postalCode: "1911",
      jobTitle: "Owner / Principal",
      department: "Leadership",
      bio: "Demo administrator account for client presentations and portfolio walkthroughs.",
    },
    {
      firstName: "Ayanda",
      surname: "Nkosi",
      fullName: "Ayanda Nkosi",
      email: "manager@sproutschoolsuite.local",
      password: hashPassword("ManagerDemo123!"),
      role: "manager",
      permissions: ["students:write", "fees:write", "finance:write"],
      isActive: true,
      contact: "0712345001",
      jobTitle: "Operations Manager",
      department: "Administration",
    },
    {
      firstName: "Lerato",
      surname: "Dlamini",
      fullName: "Lerato Dlamini",
      email: "accounts@sproutschoolsuite.local",
      password: hashPassword("AccountsDemo123!"),
      role: "accountant",
      permissions: ["fees:write", "finance:write"],
      isActive: true,
      contact: "0712345002",
      jobTitle: "Accounts Officer",
      department: "Finance",
    },
  ];

  await upsertMany(models.User, users, (entry) => ({ email: entry.email }));

  const staffEntries = [
    {
      firstName: "Thandi",
      surname: "Mabena",
      address1: "18 Palm Street, Vanderbijlpark",
      dateOfBirth: "1988-04-10",
      idNumber: "8804100001001",
      gender: "Female",
      email: "thandi.teacher@sproutschoolsuite.local",
      contact: "0723456789",
      position: "Lead Teacher",
      startDate: "2022-01-10",
    },
    {
      firstName: "Sipho",
      surname: "Khumalo",
      address1: "3 River Road, Vanderbijlpark",
      dateOfBirth: "1990-09-22",
      idNumber: "9009220001002",
      gender: "Male",
      email: "sipho.teacher@sproutschoolsuite.local",
      contact: "0734567890",
      position: "Teacher",
      startDate: "2023-03-01",
    },
    {
      firstName: "Boitumelo",
      surname: "Molefe",
      address1: "7 Market Street, Vanderbijlpark",
      dateOfBirth: "1992-02-14",
      idNumber: "9202140001003",
      gender: "Female",
      email: "boitumelo.assistant@sproutschoolsuite.local",
      contact: "0745678901",
      position: "Assistant Teacher",
      startDate: "2024-01-15",
    },
    {
      firstName: "Palesa",
      surname: "Ndlovu",
      address1: "21 Church Street, Vanderbijlpark",
      dateOfBirth: "1987-11-05",
      idNumber: "8711050001004",
      gender: "Female",
      email: "palesa.admin@sproutschoolsuite.local",
      contact: "0756789012",
      position: "Administrator",
      startDate: "2021-08-01",
    },
  ];

  await upsertMany(models.Staff, staffEntries, (entry) => ({ email: entry.email }));
  const staffDocs = await models.Staff.find({});
  const staffByEmail = getNameMap(staffDocs, (doc) => doc.email);

  const classes = [
    {
      name: "Busy Bees",
      ageStart: 1,
      ageEnd: 2,
      ageUnit: "years",
      teacherId: staffByEmail.get("boitumelo.assistant@sproutschoolsuite.local")._id.toString(),
      teacherName: "Boitumelo Molefe",
      monthlyFee: 1850,
    },
    {
      name: "Little Explorers",
      ageStart: 2,
      ageEnd: 3,
      ageUnit: "years",
      teacherId: staffByEmail.get("sipho.teacher@sproutschoolsuite.local")._id.toString(),
      teacherName: "Sipho Khumalo",
      monthlyFee: 2050,
    },
    {
      name: "Rainbow Class",
      ageStart: 3,
      ageEnd: 4,
      ageUnit: "years",
      teacherId: staffByEmail.get("thandi.teacher@sproutschoolsuite.local")._id.toString(),
      teacherName: "Thandi Mabena",
      monthlyFee: 2250,
    },
    {
      name: "Grade R Readiness",
      ageStart: 5,
      ageEnd: 6,
      ageUnit: "years",
      teacherId: staffByEmail.get("thandi.teacher@sproutschoolsuite.local")._id.toString(),
      teacherName: "Thandi Mabena",
      monthlyFee: 2600,
    },
  ];

  await upsertMany(models.Class, classes, (entry) => ({ name: entry.name }));

  const parents = [
    {
      firstName: "Kagiso",
      surname: "Molefe",
      address1: "11 Acacia Avenue, Vanderbijlpark",
      dateOfBirth: "1989-01-12",
      gender: "Male",
      idNumber: "8901120002001",
      occupation: "Electrician",
      contactNumber: "0761234501",
      email: "kagiso.molefe.demo@example.com",
      workNumber: "0165551001",
    },
    {
      firstName: "Zinhle",
      surname: "Molefe",
      address1: "11 Acacia Avenue, Vanderbijlpark",
      dateOfBirth: "1990-06-22",
      gender: "Female",
      idNumber: "9006220002002",
      occupation: "Nurse",
      contactNumber: "0761234502",
      email: "zinhle.molefe.demo@example.com",
      workNumber: "0165551002",
    },
    {
      firstName: "Brian",
      surname: "Naidoo",
      address1: "22 Palm Crescent, Vanderbijlpark",
      dateOfBirth: "1985-09-18",
      gender: "Male",
      idNumber: "8509180002003",
      occupation: "Sales Representative",
      contactNumber: "0761234503",
      email: "brian.naidoo.demo@example.com",
      workNumber: "0165551003",
    },
    {
      firstName: "Anele",
      surname: "Naidoo",
      address1: "22 Palm Crescent, Vanderbijlpark",
      dateOfBirth: "1988-02-03",
      gender: "Female",
      idNumber: "8802030002004",
      occupation: "HR Consultant",
      contactNumber: "0761234504",
      email: "anele.naidoo.demo@example.com",
      workNumber: "0165551004",
    },
    {
      firstName: "Refilwe",
      surname: "Mokoena",
      address1: "8 River Street, Vanderbijlpark",
      dateOfBirth: "1991-11-08",
      gender: "Female",
      idNumber: "9111080002005",
      occupation: "Teacher",
      contactNumber: "0761234505",
      email: "refilwe.mokoena.demo@example.com",
      workNumber: "0165551005",
    },
    {
      firstName: "Tshepo",
      surname: "Mokoena",
      address1: "8 River Street, Vanderbijlpark",
      dateOfBirth: "1989-12-29",
      gender: "Male",
      idNumber: "8912290002006",
      occupation: "Technician",
      contactNumber: "0761234506",
      email: "tshepo.mokoena.demo@example.com",
      workNumber: "0165551006",
    },
    {
      firstName: "Nomsa",
      surname: "Dube",
      address1: "17 Lakeside View, Vanderbijlpark",
      dateOfBirth: "1993-04-17",
      gender: "Female",
      idNumber: "9304170002007",
      occupation: "Pharmacist",
      contactNumber: "0761234507",
      email: "nomsa.dube.demo@example.com",
      workNumber: "0165551007",
    },
    {
      firstName: "Sibusiso",
      surname: "Dube",
      address1: "17 Lakeside View, Vanderbijlpark",
      dateOfBirth: "1990-07-30",
      gender: "Male",
      idNumber: "9007300002008",
      occupation: "Police Officer",
      contactNumber: "0761234508",
      email: "sibusiso.dube.demo@example.com",
      workNumber: "0165551008",
    },
  ];

  await upsertMany(models.Parent, parents, (entry) => ({ email: entry.email }));

  const studentEntries = [
    {
      firstName: "Ava",
      surname: "Molefe",
      dateOfBirth: "2021-05-11",
      age: "4 years",
      gender: "Female",
      address1: "11 Acacia Avenue, Vanderbijlpark",
      city: "Vanderbijlpark",
      province: "Gauteng",
      postalCode: "1911",
      homeLanguage: "English",
      allergies: "Peanuts",
      medicalAidNumber: "DISC123456",
      medicalAidScheme: "Discovery Health",
      studentClass: "Rainbow Class",
      studentStatus: "active",
      balance: 900,
      lastPaid: "2026-05-28",
      guardian1: {
        relationship: "Mother",
        firstName: "Zinhle",
        surname: "Molefe",
        email: "zinhle.molefe.demo@example.com",
        phoneNumber: "0761234502",
        idNumber: "9006220002002",
        gender: "Female",
        dateOfBirth: "1990-06-22",
        address1: "11 Acacia Avenue, Vanderbijlpark",
        city: "Vanderbijlpark",
        province: "Gauteng",
        postalCode: "1911",
        occupation: "Nurse",
        workNumber: "0165551002",
      },
      guardian2: {
        relationship: "Father",
        firstName: "Kagiso",
        surname: "Molefe",
        email: "kagiso.molefe.demo@example.com",
        phoneNumber: "0761234501",
        idNumber: "8901120002001",
        gender: "Male",
        dateOfBirth: "1989-01-12",
        address1: "11 Acacia Avenue, Vanderbijlpark",
        city: "Vanderbijlpark",
        province: "Gauteng",
        postalCode: "1911",
        occupation: "Electrician",
        workNumber: "0165551001",
      },
    },
    {
      firstName: "Lebo",
      surname: "Molefe",
      dateOfBirth: "2020-02-14",
      age: "6 years",
      gender: "Male",
      address1: "11 Acacia Avenue, Vanderbijlpark",
      city: "Vanderbijlpark",
      province: "Gauteng",
      postalCode: "1911",
      homeLanguage: "English",
      allergies: "",
      medicalAidNumber: "DISC123457",
      medicalAidScheme: "Discovery Health",
      studentClass: "Grade R Readiness",
      studentStatus: "active",
      balance: 0,
      lastPaid: "2026-05-29",
      guardian1: {
        relationship: "Mother",
        firstName: "Zinhle",
        surname: "Molefe",
        email: "zinhle.molefe.demo@example.com",
        phoneNumber: "0761234502",
        idNumber: "9006220002002",
        gender: "Female",
        dateOfBirth: "1990-06-22",
        address1: "11 Acacia Avenue, Vanderbijlpark",
        city: "Vanderbijlpark",
        province: "Gauteng",
        postalCode: "1911",
        occupation: "Nurse",
        workNumber: "0165551002",
      },
      guardian2: {
        relationship: "Father",
        firstName: "Kagiso",
        surname: "Molefe",
        email: "kagiso.molefe.demo@example.com",
        phoneNumber: "0761234501",
        idNumber: "8901120002001",
        gender: "Male",
        dateOfBirth: "1989-01-12",
        address1: "11 Acacia Avenue, Vanderbijlpark",
        city: "Vanderbijlpark",
        province: "Gauteng",
        postalCode: "1911",
        occupation: "Electrician",
        workNumber: "0165551001",
      },
    },
    {
      firstName: "Mia",
      surname: "Naidoo",
      dateOfBirth: "2022-09-03",
      age: "3 years",
      gender: "Female",
      address1: "22 Palm Crescent, Vanderbijlpark",
      city: "Vanderbijlpark",
      province: "Gauteng",
      postalCode: "1911",
      homeLanguage: "English",
      allergies: "None",
      medicalAidNumber: "GEMS111111",
      medicalAidScheme: "GEMS",
      studentClass: "Little Explorers",
      studentStatus: "active",
      balance: 500,
      lastPaid: "2026-05-26",
      guardian1: {
        relationship: "Mother",
        firstName: "Anele",
        surname: "Naidoo",
        email: "anele.naidoo.demo@example.com",
        phoneNumber: "0761234504",
        idNumber: "8802030002004",
        gender: "Female",
        dateOfBirth: "1988-02-03",
        address1: "22 Palm Crescent, Vanderbijlpark",
        city: "Vanderbijlpark",
        province: "Gauteng",
        postalCode: "1911",
        occupation: "HR Consultant",
        workNumber: "0165551004",
      },
      guardian2: {
        relationship: "Father",
        firstName: "Brian",
        surname: "Naidoo",
        email: "brian.naidoo.demo@example.com",
        phoneNumber: "0761234503",
        idNumber: "8509180002003",
        gender: "Male",
        dateOfBirth: "1985-09-18",
        address1: "22 Palm Crescent, Vanderbijlpark",
        city: "Vanderbijlpark",
        province: "Gauteng",
        postalCode: "1911",
        occupation: "Sales Representative",
        workNumber: "0165551003",
      },
    },
    {
      firstName: "Karabo",
      surname: "Mokoena",
      dateOfBirth: "2021-10-20",
      age: "4 years",
      gender: "Male",
      address1: "8 River Street, Vanderbijlpark",
      city: "Vanderbijlpark",
      province: "Gauteng",
      postalCode: "1911",
      homeLanguage: "Sesotho",
      allergies: "Dairy",
      medicalAidNumber: "BON123456",
      medicalAidScheme: "Bonitas",
      studentClass: "Rainbow Class",
      studentStatus: "active",
      balance: 0,
      lastPaid: "2026-05-25",
      guardian1: {
        relationship: "Mother",
        firstName: "Refilwe",
        surname: "Mokoena",
        email: "refilwe.mokoena.demo@example.com",
        phoneNumber: "0761234505",
        idNumber: "9111080002005",
        gender: "Female",
        dateOfBirth: "1991-11-08",
        address1: "8 River Street, Vanderbijlpark",
        city: "Vanderbijlpark",
        province: "Gauteng",
        postalCode: "1911",
        occupation: "Teacher",
        workNumber: "0165551005",
      },
      guardian2: {
        relationship: "Father",
        firstName: "Tshepo",
        surname: "Mokoena",
        email: "tshepo.mokoena.demo@example.com",
        phoneNumber: "0761234506",
        idNumber: "8912290002006",
        gender: "Male",
        dateOfBirth: "1989-12-29",
        address1: "8 River Street, Vanderbijlpark",
        city: "Vanderbijlpark",
        province: "Gauteng",
        postalCode: "1911",
        occupation: "Technician",
        workNumber: "0165551006",
      },
    },
    {
      firstName: "Amahle",
      surname: "Dube",
      dateOfBirth: "2023-06-08",
      age: "2 years",
      gender: "Female",
      address1: "17 Lakeside View, Vanderbijlpark",
      city: "Vanderbijlpark",
      province: "Gauteng",
      postalCode: "1911",
      homeLanguage: "isiZulu",
      allergies: "",
      medicalAidNumber: "MOM123456",
      medicalAidScheme: "Momentum",
      studentClass: "Busy Bees",
      studentStatus: "active",
      balance: 1250,
      lastPaid: "2026-05-18",
      guardian1: {
        relationship: "Mother",
        firstName: "Nomsa",
        surname: "Dube",
        email: "nomsa.dube.demo@example.com",
        phoneNumber: "0761234507",
        idNumber: "9304170002007",
        gender: "Female",
        dateOfBirth: "1993-04-17",
        address1: "17 Lakeside View, Vanderbijlpark",
        city: "Vanderbijlpark",
        province: "Gauteng",
        postalCode: "1911",
        occupation: "Pharmacist",
        workNumber: "0165551007",
      },
      guardian2: {
        relationship: "Father",
        firstName: "Sibusiso",
        surname: "Dube",
        email: "sibusiso.dube.demo@example.com",
        phoneNumber: "0761234508",
        idNumber: "9007300002008",
        gender: "Male",
        dateOfBirth: "1990-07-30",
        address1: "17 Lakeside View, Vanderbijlpark",
        city: "Vanderbijlpark",
        province: "Gauteng",
        postalCode: "1911",
        occupation: "Police Officer",
        workNumber: "0165551008",
      },
    },
    {
      firstName: "Jamie",
      surname: "Naidoo",
      dateOfBirth: "2020-12-01",
      age: "5 years",
      gender: "Male",
      address1: "22 Palm Crescent, Vanderbijlpark",
      city: "Vanderbijlpark",
      province: "Gauteng",
      postalCode: "1911",
      homeLanguage: "English",
      allergies: "",
      medicalAidNumber: "GEMS222222",
      medicalAidScheme: "GEMS",
      studentClass: "Grade R Readiness",
      studentStatus: "active",
      balance: 650,
      lastPaid: "2026-05-20",
      guardian1: {
        relationship: "Mother",
        firstName: "Anele",
        surname: "Naidoo",
        email: "anele.naidoo.demo@example.com",
        phoneNumber: "0761234504",
        idNumber: "8802030002004",
        gender: "Female",
        dateOfBirth: "1988-02-03",
        address1: "22 Palm Crescent, Vanderbijlpark",
        city: "Vanderbijlpark",
        province: "Gauteng",
        postalCode: "1911",
        occupation: "HR Consultant",
        workNumber: "0165551004",
      },
      guardian2: {
        relationship: "Father",
        firstName: "Brian",
        surname: "Naidoo",
        email: "brian.naidoo.demo@example.com",
        phoneNumber: "0761234503",
        idNumber: "8509180002003",
        gender: "Male",
        dateOfBirth: "1985-09-18",
        address1: "22 Palm Crescent, Vanderbijlpark",
        city: "Vanderbijlpark",
        province: "Gauteng",
        postalCode: "1911",
        occupation: "Sales Representative",
        workNumber: "0165551003",
      },
    },
  ];

  await upsertMany(
    models.Student,
    studentEntries,
    (entry) => ({
      firstName: entry.firstName,
      surname: entry.surname,
      "guardian1.email": entry.guardian1.email,
    })
  );

  const studentDocs = await models.Student.find({});
  const studentsByName = getNameMap(studentDocs, (doc) => `${doc.firstName} ${doc.surname}`);
  const ava = studentsByName.get("Ava Molefe");
  const lebo = studentsByName.get("Lebo Molefe");
  if (ava && lebo) {
    await models.Student.updateOne(
      { _id: ava._id },
      { $set: { linkedStudentIds: [lebo._id.toString()] } }
    );
    await models.Student.updateOne(
      { _id: lebo._id },
      { $set: { linkedStudentIds: [ava._id.toString()] } }
    );
  }

  const schoolFeesEntries = [
    {
      year: 2026,
      registrationFee: 950,
      ageStart: 1,
      ageEnd: 2,
      ageUnit: "years",
      monthlyFee: 1850,
      yearlyFee: 20350,
      siblingDiscountType: "percentage",
      siblingDiscountPrice: 10,
    },
    {
      year: 2026,
      registrationFee: 950,
      ageStart: 2,
      ageEnd: 3,
      ageUnit: "years",
      monthlyFee: 2050,
      yearlyFee: 22550,
      siblingDiscountType: "percentage",
      siblingDiscountPrice: 10,
    },
    {
      year: 2026,
      registrationFee: 950,
      ageStart: 3,
      ageEnd: 4,
      ageUnit: "years",
      monthlyFee: 2250,
      yearlyFee: 24750,
      siblingDiscountType: "percentage",
      siblingDiscountPrice: 10,
    },
    {
      year: 2026,
      registrationFee: 1100,
      ageStart: 5,
      ageEnd: 6,
      ageUnit: "years",
      monthlyFee: 2600,
      yearlyFee: 28600,
      siblingDiscountType: "amount-per-child",
      siblingDiscountPrice: 250,
    },
  ];

  await upsertMany(
    models.SchoolFees,
    schoolFeesEntries,
    (entry) => ({
      year: entry.year,
      ageStart: entry.ageStart,
      ageEnd: entry.ageEnd,
      ageUnit: entry.ageUnit,
    })
  );

  const schoolFeeDocs = await models.SchoolFees.find({});
  const schoolFeesByBand = getNameMap(
    schoolFeeDocs,
    (doc) => `${doc.ageStart}-${doc.ageEnd}-${doc.ageUnit}`
  );

  const studentFeesEntries = [
    {
      studentName: "Ava Molefe",
      feeKey: "3-4-years",
      startDate: "2026-01-01",
      endDate: "2026-12-31",
      fees: 2250,
      totalFees: 24750,
      paidAmount: 23850,
      balance: 900,
      paymentFrequency: "monthly",
      paymentDate: 5,
      discountType: "none",
      discountValue: 0,
      registrationNotes: "Sibling discount applied in profile only.",
    },
    {
      studentName: "Lebo Molefe",
      feeKey: "5-6-years",
      startDate: "2026-01-01",
      endDate: "2026-12-31",
      fees: 2600,
      totalFees: 28600,
      paidAmount: 28600,
      balance: 0,
      paymentFrequency: "monthly",
      paymentDate: 5,
      discountType: "amount",
      discountValue: 250,
      registrationNotes: "Sibling discount demo record.",
    },
    {
      studentName: "Mia Naidoo",
      feeKey: "2-3-years",
      startDate: "2026-01-01",
      endDate: "2026-12-31",
      fees: 2050,
      totalFees: 22550,
      paidAmount: 22050,
      balance: 500,
      paymentFrequency: "monthly",
      paymentDate: 7,
      discountType: "none",
      discountValue: 0,
      registrationNotes: "",
    },
    {
      studentName: "Karabo Mokoena",
      feeKey: "3-4-years",
      startDate: "2026-01-01",
      endDate: "2026-12-31",
      fees: 2250,
      totalFees: 24750,
      paidAmount: 24750,
      balance: 0,
      paymentFrequency: "monthly",
      paymentDate: 3,
      discountType: "none",
      discountValue: 0,
      registrationNotes: "",
    },
    {
      studentName: "Amahle Dube",
      feeKey: "1-2-years",
      startDate: "2026-01-01",
      endDate: "2026-12-31",
      fees: 1850,
      totalFees: 20350,
      paidAmount: 19100,
      balance: 1250,
      paymentFrequency: "monthly",
      paymentDate: 1,
      discountType: "none",
      discountValue: 0,
      registrationNotes: "Balance intentionally left for overdue-state demo.",
    },
    {
      studentName: "Jamie Naidoo",
      feeKey: "5-6-years",
      startDate: "2026-01-01",
      endDate: "2026-12-31",
      fees: 2600,
      totalFees: 28600,
      paidAmount: 27950,
      balance: 650,
      paymentFrequency: "monthly",
      paymentDate: 7,
      discountType: "percentage",
      discountValue: 10,
      registrationNotes: "Sibling discount showcase record.",
    },
  ];

  const normalizedStudentFees = studentFeesEntries.map((entry) => {
    const student = studentsByName.get(entry.studentName);
    const schoolFees = schoolFeesByBand.get(entry.feeKey);

    if (!student || !schoolFees) {
      throw new Error(`Missing student or school fee band for ${entry.studentName}.`);
    }

    return {
      studentId: student._id.toString(),
      schoolFeesRegId: schoolFees._id.toString(),
      startDate: entry.startDate,
      endDate: entry.endDate,
      fees: entry.fees,
      totalFees: entry.totalFees,
      paidAmount: entry.paidAmount,
      balance: entry.balance,
      paymentFrequency: entry.paymentFrequency,
      paymentDate: entry.paymentDate,
      discountType: entry.discountType,
      discountValue: entry.discountValue,
      registrationNotes: entry.registrationNotes,
    };
  });

  await upsertMany(
    models.StudentFees,
    normalizedStudentFees,
    (entry) => ({
      studentId: entry.studentId,
      schoolFeesRegId: entry.schoolFeesRegId,
      startDate: entry.startDate,
    })
  );

  const payments = [
    ["Ava Molefe", 2250, "EFT", "2026-03-05", "school-fees"],
    ["Ava Molefe", 2250, "Cash", "2026-04-04", "school-fees"],
    ["Ava Molefe", 1800, "EFT", "2026-05-28", "school-fees"],
    ["Lebo Molefe", 2600, "EFT", "2026-05-29", "school-fees"],
    ["Mia Naidoo", 2050, "Card", "2026-05-26", "school-fees"],
    ["Karabo Mokoena", 2250, "EFT", "2026-05-25", "school-fees"],
    ["Amahle Dube", 1200, "Cash", "2026-05-18", "school-fees"],
    ["Jamie Naidoo", 1950, "Card", "2026-05-20", "school-fees"],
  ].map(([studentName, amount, paymentMethod, paymentDate, transactionType]) => {
    const student = studentsByName.get(studentName);
    const [firstName, surname] = studentName.split(" ");
    return {
      studentId: student._id.toString(),
      firstName,
      surname,
      amount,
      paymentMethod,
      paymentDate,
      transactionType,
    };
  });

  await upsertMany(
    models.Payment,
    payments,
    (entry) => ({
      studentId: entry.studentId,
      amount: entry.amount,
      paymentDate: entry.paymentDate,
      transactionType: entry.transactionType,
    })
  );

  const feeTransactions = [
    ["Ava Molefe", 950, "EFT", "2026-01-08", "registration"],
    ["Lebo Molefe", 1100, "EFT", "2026-01-08", "registration"],
    ["Mia Naidoo", 950, "Card", "2026-01-10", "registration"],
    ["Karabo Mokoena", 950, "EFT", "2026-01-11", "registration"],
    ["Amahle Dube", 950, "Cash", "2026-01-13", "registration"],
    ["Jamie Naidoo", 1100, "Card", "2026-01-10", "registration"],
  ].map(([studentName, amount, paymentMethod, paymentDate, feeType]) => {
    const student = studentsByName.get(studentName);
    return {
      studentId: student._id.toString(),
      amount,
      paymentMethod,
      paymentDate,
      feeType,
    };
  });

  await upsertMany(
    models.FeeTransaction,
    feeTransactions,
    (entry) => ({
      studentId: entry.studentId,
      amount: entry.amount,
      paymentDate: entry.paymentDate,
      feeType: entry.feeType,
    })
  );

  const salaryEntries = [
    ["thandi.teacher@sproutschoolsuite.local", 16800, 1200, 450, "2026-05-25", "Active"],
    ["sipho.teacher@sproutschoolsuite.local", 14500, 750, 300, "2026-05-25", "Active"],
    ["boitumelo.assistant@sproutschoolsuite.local", 9800, 500, 120, "2026-05-25", "Active"],
    ["palesa.admin@sproutschoolsuite.local", 13200, 0, 280, "2026-05-25", "Active"],
  ].map(([email, baseSalary, bonuses, deductions, paymentDate, staffStatus]) => ({
    staffId: staffByEmail.get(email)._id.toString(),
    baseSalary,
    bonuses,
    deductions,
    paymentDate,
    staffStatus,
  }));

  await upsertMany(
    models.StaffSalary,
    salaryEntries,
    (entry) => ({
      staffId: entry.staffId,
      paymentDate: entry.paymentDate,
    })
  );

  const groceries = [
    {
      summery: "Weekly fruit, cereal and milk supplies",
      totalPaid: 1840,
      store: "Makro Vanderbijlpark",
      date: "2026-05-12",
    },
    {
      summery: "Cleaning supplies and paper towels",
      totalPaid: 960,
      store: "Checkers Hyper",
      date: "2026-05-19",
    },
    {
      summery: "Lunch ingredients for winter menu",
      totalPaid: 1325,
      store: "Boxer",
      date: "2026-05-26",
    },
  ];

  await upsertMany(
    models.Grocery,
    groceries,
    (entry) => ({ summery: entry.summery, date: entry.date })
  );

  const pettyCashEntries = [
    {
      itemName: "Crayons and drawing pads",
      quantity: 12,
      price: 420,
      store: "Crazy Store",
      category: "Stationery",
      date: "2026-05-09",
    },
    {
      itemName: "First aid restock",
      quantity: 1,
      price: 385,
      store: "Clicks",
      category: "Medical",
      date: "2026-05-15",
    },
    {
      itemName: "Playground ball set",
      quantity: 3,
      price: 540,
      store: "Game",
      category: "Sports",
      date: "2026-05-23",
    },
  ];

  await upsertMany(
    models.PettyCash,
    pettyCashEntries,
    (entry) => ({ itemName: entry.itemName, date: entry.date })
  );

  const events = [
    {
      eventName: "Winter Family Fun Day",
      amount: 120,
      description: "Family ticket fundraiser with games, food and crafts.",
      date: "2026-06-20",
    },
    {
      eventName: "Spring Hat Parade",
      amount: 80,
      description: "Creative parade event used to demo event ticket tracking.",
      date: "2026-09-12",
    },
  ];

  await upsertMany(
    models.Event,
    events,
    (entry) => ({ eventName: entry.eventName, date: entry.date })
  );

  const eventDocs = await models.Event.find({});
  const eventsByName = getNameMap(eventDocs, (doc) => doc.eventName);

  const eventTransactions = [
    ["Winter Family Fun Day", "Ava Molefe", 240, "2026-05-28", 2, "paid"],
    ["Winter Family Fun Day", "Lebo Molefe", 120, "2026-05-29", 1, "paid"],
    ["Winter Family Fun Day", "Mia Naidoo", 120, "2026-05-30", 1, "pending"],
    ["Spring Hat Parade", "Amahle Dube", 80, "2026-05-31", 1, "pending"],
  ].map(([eventName, studentName, amount, datePaid, quantity, paymentStatus]) => {
    const event = eventsByName.get(eventName);
    const student = studentsByName.get(studentName);
    return {
      eventId: event._id.toString(),
      eventName,
      childId: student._id.toString(),
      childName: studentName,
      amount,
      datePaid,
      quantity,
      paymentStatus,
    };
  });

  await upsertMany(
    models.EventTransaction,
    eventTransactions,
    (entry) => ({
      eventId: entry.eventId,
      childId: entry.childId,
      datePaid: entry.datePaid,
    })
  );

  console.log("Demo seed complete.");
  console.log(`Database: ${mongoose.connection.name}`);
  console.log(`Admin email: ${adminEmail}`);
  console.log(`Admin password: ${adminPassword}`);
  console.log(`Students: ${studentDocs.length}`);
  console.log(`Staff: ${staffDocs.length}`);
  console.log(`Events: ${eventDocs.length}`);
  if (!reset) {
    console.log("Tip: run `npm run seed:demo -- --reset` to rebuild the demo dataset from scratch.");
  }

  await mongoose.disconnect();
}

run()
  .then(() => process.exit(0))
  .catch(async (error) => {
    console.error("Demo seed failed:", error.message);
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
    process.exit(1);
  });
