const fs=require("fs");const lines=fs.readFileSync("src/app/index.tsx","utf8").split(/\r?\n/);for(let i=548;i<588;i++)console.log((i+1)+": "+lines[i]);
