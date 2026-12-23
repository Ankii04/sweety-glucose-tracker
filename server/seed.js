import bcrypt from "bcrypt";
import { db } from "./db.js";
import { today } from "../glucose.js";

try {
  const hash = await bcrypt.hash("SweetDemo42!", 12);
  const {
    rows: [demo],
  } = await db.query(
    "INSERT INTO users(name,email,password_hash) VALUES('Mira Shah','demo@example.com',$1) ON CONFLICT DO NOTHING RETURNING id",
    [hash],
  );
  if (demo) {
    await db.query(
      `INSERT INTO readings(user_id,day,slot,value)
 SELECT $1, $2::date - n, s, (ARRAY[92,131,142,124])[s+1] + (n*17+s*7+n*n)%29-12
 FROM generate_series(0,62) AS n CROSS JOIN generate_series(0,3) AS s
 WHERE n>0 OR s<3`,
      [demo.id, today()],
    );
    console.log("Created synthetic demo readings.");
  } else console.log("Demo email already exists. No records changed.");
} finally {
  await db.end();
}
