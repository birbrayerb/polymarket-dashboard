import { authGet } from './_auth.js';

export default async function handler(req, res) {
  const { status, body } = await authGet('/v1/portfolio/activities');
  res.status(status).setHeader('Content-Type', 'application/json').end(body);
}
