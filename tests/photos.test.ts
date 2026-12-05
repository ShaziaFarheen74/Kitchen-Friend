/*
 * Photo lookup against a stand-in Wikimedia Commons and Openverse:
 * licence rules, "the title names the dish" preference, and rate-limit handling.
 */
import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { after, before, test } from "node:test";
import { findLicensedPhoto, type PhotoReport, type PhotoSources } from "../src/lib/library/photos";

interface CommonsFile {
  title: string;
  description: string;
  license: string;
  width?: number;
}

let server: Server;
let base = "";
let commons: CommonsFile[] = [];
let commonsStatus: { code: number; retryAfter?: string } = { code: 200 };
let openverseStatus: { code: number; retryAfter?: string } = { code: 200 };
let hits = { commons: 0, openverse: 0 };

const sources = (patienceMs = 0): PhotoSources => ({ commonsUrl: `${base}/commons`, openverseUrl: `${base}/openverse`, userAgent: "test", patienceMs });

before(async () => {
  server = createServer((req, res) => {
    const send = (code: number, body: unknown, headers: Record<string, string> = {}) => {
      res.writeHead(code, { "content-type": "application/json", ...headers });
      res.end(JSON.stringify(body));
    };
    if (req.url?.startsWith("/commons/")) {
      hits.commons++;
      if (commonsStatus.code !== 200) return send(commonsStatus.code, {}, commonsStatus.retryAfter ? { "retry-after": commonsStatus.retryAfter } : {});
      const pages = Object.fromEntries(
        commons.map((f, i) => [
          String(i + 1),
          {
            title: `File:${f.title}.jpg`,
            index: i + 1,
            imageinfo: [
              {
                url: `https://upload.example/${i}.jpg`,
                thumburl: `https://upload.example/thumb/${i}.jpg?utm_source=x`,
                descriptionurl: `https://commons.example/wiki/File:${i}`,
                mime: "image/jpeg",
                width: f.width ?? 1600,
                height: 1200,
                extmetadata: { License: { value: f.license }, LicenseShortName: { value: f.license }, Artist: { value: "<a href='#'>A Cook</a>" }, ImageDescription: { value: f.description } },
              },
            ],
          },
        ]),
      );
      return send(200, { query: { pages } });
    }
    if (req.url?.startsWith("/openverse/")) {
      hits.openverse++;
      if (openverseStatus.code !== 200) return send(openverseStatus.code, {}, openverseStatus.retryAfter ? { "retry-after": openverseStatus.retryAfter } : {});
      return send(200, { results: [] });
    }
    send(404, {});
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
after(() => server.close());

const reset = () => {
  commons = [];
  commonsStatus = { code: 200 };
  openverseStatus = { code: 200 };
  hits = { commons: 0, openverse: 0 };
};

test("a photo is used only with a licence that allows reuse", async () => {
  reset();
  commons = [
    { title: "Masala dosa", description: "Masala dosa", license: "cc-by-nc-2.0" },
    { title: "Masala dosa plate", description: "Masala dosa", license: "All rights reserved" },
    { title: "Masala dosa at home", description: "Masala dosa", license: "cc-by-sa-4.0" },
  ];
  const photo = await findLicensedPhoto(["Masala Dosa"], sources());
  assert.ok(photo);
  assert.match(photo.attribution, /Masala dosa at home/);
  assert.equal(photo.license, "cc-by-sa-4.0");
  assert.equal(photo.creator, "A Cook");
  assert.equal(photo.url, "https://upload.example/thumb/2.jpg", "tracking parameters are dropped");

  commons = commons.slice(0, 2);
  assert.equal(await findLicensedPhoto(["Masala Dosa"], sources()), null, "nothing usable → no photo, never a guess");
});

test("a photo whose title names the dish beats one that only mentions it", async () => {
  reset();
  commons = [
    { title: "Sweet potato snack in a bowl", description: "Served like aloo chaat, with chutney", license: "cc0" },
    { title: "Aloo chaat Delhi", description: "Street food", license: "cc-by-4.0" },
  ];
  assert.match((await findLicensedPhoto(["Aloo Chaat"], sources()))!.attribution, /Aloo chaat Delhi/);
  commons = commons.slice(0, 1);
  assert.match((await findLicensedPhoto(["Aloo Chaat"], sources()))!.attribution, /Sweet potato snack/, "a description match is the fallback");
});

test("logos, maps and tiny images are never used", async () => {
  reset();
  commons = [
    { title: "Pav bhaji restaurant logo", description: "Pav bhaji", license: "cc0" },
    { title: "Pav bhaji", description: "Pav bhaji", license: "cc0", width: 300 },
  ];
  assert.equal(await findLicensedPhoto(["Pav Bhaji"], sources()), null);
});

test("'too many requests' is reported as not checked, not as 'no photo', and the source is left alone", async () => {
  reset();
  commonsStatus = { code: 429, retryAfter: "120" };
  openverseStatus = { code: 429, retryAfter: "300" };
  const report: PhotoReport = { limited: new Set() };
  assert.equal(await findLicensedPhoto(["Rate Limit Dish One"], sources(), report), null);
  // Both stand-ins live on one host name here, so one refusal rests them both.
  assert.equal(report.limited.size, 1);
  assert.deepEqual(hits, { commons: 1, openverse: 0 });

  // While told to stay away, the source is not asked again.
  const again: PhotoReport = { limited: new Set() };
  assert.equal(await findLicensedPhoto(["Rate Limit Dish Two"], sources(), again), null);
  assert.equal(again.limited.size, 1);
  assert.deepEqual(hits, { commons: 1, openverse: 0 }, "no further requests while resting");
});
