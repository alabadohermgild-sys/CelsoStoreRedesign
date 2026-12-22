const U = require('./_lib/util');

module.exports = U.handler({
  async POST({ req, body }) {
    if (!process.env.ADMIN_PASSWORD) throw U.fail(503, 'Admin sign-in is not set up. Add ADMIN_PASSWORD in your project settings.');
    await U.limit(req, 'login', 8, 600);
    if (!U.same(body.password || '', process.env.ADMIN_PASSWORD)) throw U.fail(401, 'Incorrect password.');
    return { token: U.issueToken() };
  },
});
