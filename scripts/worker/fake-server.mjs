// Stands in for everything the Worker would reach on the internet: LeetCode's
// GraphQL address, Expo's push service, and anything else, which is refused.
// The problems are made up.

import { createServer } from 'node:http';

const PROBLEMS = Array.from({ length: 1201 }, (_, i) => ({
  questionFrontendId: String(i + 1),
  title: `Made-up Problem ${i + 1}`,
  titleSlug: `made-up-problem-${i + 1}`,
  difficulty: ['Easy', 'Medium', 'Hard'][i % 3],
  isPaidOnly: i % 10 === 0,
  topicTags: [{ name: i % 2 ? 'Array' : 'Graph' }],
}));

export async function startFakeServer(session) {
  /** What the tests set: the account's solves, newest first, and how LeetCode behaves. */
  let state = {};
  let pushes = [];
  let refused = [];
  let polls = 0;
  const reset = () => {
    state = { username: null, recent: [], percentiles: {}, cookieExpired: false, blocked: false };
    pushes = [];
    refused = [];
    polls = 0;
  };
  reset();

  function graphql(req, { query, variables }) {
    if (state.blocked) return [200, '<html>Just a moment...</html>'];
    const signedIn = (req.headers.cookie ?? '').includes(`LEETCODE_SESSION=${session}`) && !state.cookieExpired;
    const field = /\{\s*(?:\w+:\s*)?(\w+)\s*\(/.exec(query)?.[1];
    switch (field) {
      case 'recentAcSubmissionList': {
        polls++;
        if (variables.username !== state.username) return [200, { data: { recentAcSubmissionList: null } }];
        return [200, { data: { recentAcSubmissionList: state.recent.slice(0, variables.limit) } }];
      }
      case 'question': {
        const p = PROBLEMS.find((x) => x.titleSlug === variables.titleSlug);
        return [200, { data: { question: p ? { difficulty: p.difficulty, topicTags: p.topicTags } : null } }];
      }
      case 'questionList':
        return [200, { data: { problemsetQuestionList: { total: PROBLEMS.length, questions: PROBLEMS.slice(variables.skip, variables.skip + variables.limit) } } }];
      case 'submissionDetails': {
        if (!signedIn) return [403, { detail: 'forbidden' }];
        if (!Number.isInteger(variables.submissionId)) return [400, { errors: [{ message: 'submissionId must be an Int' }] }];
        return [200, { data: { submissionDetails: { runtimePercentile: state.percentiles[variables.submissionId] ?? null, memoryPercentile: null } } }];
      }
      case 'favoriteQuestionList':
        if (!signedIn) return [403, { detail: 'forbidden' }];
        return [200, { data: { favoriteQuestionList: { questions: variables.favoriteSlug === 'acme-all' ? PROBLEMS.slice(0, 3) : [], hasMore: false } } }];
      default:
        return [400, { errors: [{ message: `unknown field ${field}` }] }];
    }
  }

  const server = createServer(async (req, res) => {
    let text = '';
    for await (const chunk of req) text += chunk;
    const url = new URL(req.url, 'http://fake');
    const body = text ? JSON.parse(text) : null;
    let status = 200;
    let reply = { ok: true };
    if (url.pathname === '/graphql') [status, reply] = graphql(req, body);
    else if (url.pathname === '/outside') {
      const wanted = url.searchParams.get('url') ?? '';
      if (wanted === 'https://exp.host/--/api/v2/push/send') {
        pushes.push(body);
        reply = { data: { status: 'ok', id: 'fake-ticket' } };
      } else {
        refused.push(wanted);
        status = 403;
      }
    } else if (url.pathname === '/set') Object.assign(state, body);
    else if (url.pathname === '/reset') reset();
    else if (url.pathname === '/seen') reply = { pushes, refused, polls };
    else status = 404;
    res.writeHead(status, { 'Content-Type': 'application/json' });
    res.end(typeof reply === 'string' ? reply : JSON.stringify(reply));
  });
  await new Promise((ready) => server.listen(0, '127.0.0.1', ready));
  return { url: `http://127.0.0.1:${server.address().port}`, stop: () => server.close() };
}
