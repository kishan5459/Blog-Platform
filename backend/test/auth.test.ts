import jwt from 'jsonwebtoken';
import { describe, expect, it } from 'vitest';

import Token from '@/models/token';
import User from '@/models/user';
import { api, PASSWORD, signUp, signUpAdmin, useDatabase, V1 } from './helpers';

useDatabase();

const login = (email: string, password: string) =>
  api().post(`${V1}/auth/login`).send({ email, password });

describe('register', () => {
  it('creates a user, hashes the password and sets an HttpOnly cookie', async () => {
    const res = await api()
      .post(`${V1}/auth/register`)
      .send({ email: 'New@Example.com', password: PASSWORD });

    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({
      email: 'new@example.com',
      role: 'user',
    });
    expect(res.body.accessToken).toBeTruthy();
    expect(String(res.headers['set-cookie'])).toMatch(
      /HttpOnly.*SameSite=Strict/,
    );

    const saved = await User.findOne().select('+password').lean();
    expect(saved?.password).not.toBe(PASSWORD);
  });

  it('allows admin sign-up only for listed emails', async () => {
    const res = await api().post(`${V1}/auth/register`).send({
      email: 'someone@example.com',
      password: PASSWORD,
      role: 'admin',
    });
    expect(res.status).toBe(403);
    expect((await signUpAdmin()).user.role).toBe('admin');
  });

  it('rejects a taken email, in any letter case', async () => {
    await signUp('taken@example.com');
    const res = await api()
      .post(`${V1}/auth/register`)
      .send({ email: 'TAKEN@example.com', password: PASSWORD });
    expect(res.status).toBe(400);
    expect(res.body.errors.email.msg).toMatch(/already in use/);
  });

  it('reports invalid fields without echoing the password', async () => {
    const res = await api()
      .post(`${V1}/auth/register`)
      .send({ email: 'nope', password: 'short' });
    expect(res.status).toBe(400);
    expect(Object.keys(res.body.errors).sort()).toEqual(['email', 'password']);
    expect(JSON.stringify(res.body)).not.toContain('short');
  });
});

describe('login', () => {
  it('accepts the right password', async () => {
    await signUp();
    const res = await login('User@example.com', PASSWORD);
    expect(res.status).toBe(200);
    expect(res.body.user.password).toBeUndefined();
  });

  it('gives the same answer for a wrong password and an unknown email', async () => {
    await signUp();
    const wrong = await login('user@example.com', 'wrong-password');
    const unknown = await login('ghost@example.com', PASSWORD);
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(unknown.body).toEqual(wrong.body);
  });

  it('rejects a query object instead of an email', async () => {
    const res = await api()
      .post(`${V1}/auth/login`)
      .send({ email: { $ne: null }, password: PASSWORD });
    expect(res.status).toBe(400);
  });
});

describe('session', () => {
  it('issues a new access token from the refresh cookie', async () => {
    const { cookie } = await signUp();
    const res = await api()
      .post(`${V1}/auth/refresh-token`)
      .set('Cookie', cookie);
    expect(res.status).toBe(200);
    expect(res.body.accessToken).toBeTruthy();
  });

  it('stops working after logout', async () => {
    const { cookie } = await signUp();
    expect(
      (await api().post(`${V1}/auth/logout`).set('Cookie', cookie)).status,
    ).toBe(204);
    expect(await Token.countDocuments()).toBe(0);
    const res = await api()
      .post(`${V1}/auth/refresh-token`)
      .set('Cookie', cookie);
    expect(res.status).toBe(401);
  });

  it('logs out without a cookie, and refuses a missing or forged one', async () => {
    expect((await api().post(`${V1}/auth/logout`)).status).toBe(204);
    expect((await api().post(`${V1}/auth/refresh-token`)).status).toBe(401);
    const forged = jwt.sign({ userId: 'x' }, 'other-secret');
    const res = await api()
      .post(`${V1}/auth/refresh-token`)
      .set('Cookie', `refreshToken=${forged}`);
    expect(res.status).toBe(401);
  });

  it('refuses missing, invalid and orphaned access tokens', async () => {
    const me = () => api().get(`${V1}/users/current`);
    expect((await me()).status).toBe(401);
    expect((await me().set('Authorization', 'Bearer nope')).status).toBe(401);

    const { auth } = await signUp();
    expect((await me().set(auth)).status).toBe(200);
    await User.deleteMany({});
    expect((await me().set(auth)).status).toBe(401);
  });
});
