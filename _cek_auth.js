const fs = require("fs");
const file = "src/app/auth.tsx";
let code = fs.readFileSync(file, "utf8");
code = code.replace(/\s*<Text style=\{s\.subGoogle\}>[\s\S]*?<\/Text>\s*/g, "\n");
code = code.replace(/\s*subGoogle:\s*\{[\s\S]*?\},\s*/g, "\n");
fs.writeFileSync(file, code, "utf8");
console.log("OK: Teks 'Tanpa perlu unggah KTP' sudah dihapus dari src/app/auth.tsx.");
