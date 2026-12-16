// import { createServer } from "https";
// import { readFileSync, existsSync } from "fs";
// import path from "path";
// import next from "next";
//
// const port = parseInt(process.env.PORT || "5002", 10);
// const hostname = process.env.HOSTNAME || "0.0.0.0";
//
// const certPath =
//   process.env.SSL_CERT_PATH || path.join(process.cwd(), "certs", "cert.pem");
// const keyPath =
//   process.env.SSL_KEY_PATH || path.join(process.cwd(), "certs", "key.pem");
//
// if (!existsSync(certPath) || !existsSync(keyPath)) {
//   console.error(
//     `Missing SSL certificates at:\n  cert: ${certPath}\n  key:  ${keyPath}\nRun "bash setup-https.sh" first.`,
//   );
//   process.exit(1);
// }
//
// const httpsOptions = {
//   key: readFileSync(keyPath),
//   cert: readFileSync(certPath),
// };
//
// const app = next({ dev: false, hostname, port });
// const handle = app.getRequestHandler();
//
// app.prepare().then(() => {
//   createServer(httpsOptions, (req, res) => {
//     handle(req, res);
//   }).listen(port, hostname, () => {
//     console.log(`> Next.js HTTPS server ready on https://${hostname}:${port}`);
//   });
// });
