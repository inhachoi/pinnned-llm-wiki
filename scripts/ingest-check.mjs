#!/usr/bin/env node
// 주간 수집 결과 점검: 재료를 빠짐없이 처리했는지 log.md로 확인한다. 실패하면 exit 1 (워크플로우가 저장하지 않는다).
//   node scripts/ingest-check.mjs --since YYYY-MM-DD --until YYYY-MM-DD --today YYYY-MM-DD
// env: GH_TOKEN. 원문 내용은 출력하지 않는다 (공개 로그).
import { execFileSync } from "node:child_process"
import { existsSync, readdirSync, readFileSync } from "node:fs"

const args = process.argv.slice(2)
const flag = (name) => args[args.indexOf(`--${name}`) + 1]
const [since, until, today] = ["since", "until", "today"].map(flag)
const run = (command, list) => execFileSync(command, list, { encoding: "utf8" })

const REPOS = { fe: "mash-up-kr/Pinnned", be: "mash-up-kr/udumeoli-spring" }
const MEETINGS = ".notion-tmp/meetings"

const log = readFileSync("wiki/log.md", "utf8")
const isEntry = (line) => line.startsWith(`## [${today}] ingest | `)
const count = (text) => text.split(/\r?\n/).filter(isEntry).length
const problems = []

if (count(log) <= count(run("git", ["show", "origin/main:wiki/log.md"])))
  problems.push(`log.md에 이번 수집 줄이 없다 ([${today}] ingest)`)

// 본문에 wiki: 줄이 있는 PR은 가장 강한 근거다. 반영하든 버리든 log.md에 번호가 남아야 한다.
for (const [prefix, repo] of Object.entries(REPOS)) {
  const pulls = JSON.parse(
    run("gh", ["pr", "list", "-R", repo, "--state", "merged", "--search", `merged:${since}..${until}`, "--limit", "100", "--json", "number,body"])
  )
  for (const { number, body } of pulls)
    if (/^\s*(?:[-*]\s*)?wiki:/m.test(body) && !new RegExp(`${prefix}#${number}\\b`).test(log))
      problems.push(`${prefix}#${number}의 wiki: 줄을 처리한 기록이 없다`)
}

for (const file of existsSync(MEETINGS) ? readdirSync(MEETINGS) : []) {
  const id = `meeting:${file.slice(0, 10)}`
  if (!log.includes(id)) problems.push(`${id} 회의록을 처리한 기록이 없다`)
}

for (const problem of problems) console.error(`::error::${problem}`)
if (problems.length > 0) process.exit(1)
console.log("수집 점검 통과")
