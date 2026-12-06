import assert from 'node:assert/strict';
import type { TestContext } from 'node:test';
import { describe, it } from 'node:test';

import type { Resend } from 'resend';

import Notification from '../Notification.ts';

interface IEmailMessage {
  from: string;
  to: string;
  subject: string;
  html: string;
}

function createMockMailer(t: TestContext) {
  const send = t.mock.fn(async (_message: IEmailMessage) => ({
    data: { id: 'email-id' },
    error: null,
  }));
  const mailer = { emails: { send } } as unknown as Resend;
  return { mailer, send };
}

describe('notification', () => {
  const mockUser = { id: '123', email: 'test@test.com' };
  const mockLeague = { name: 'Test League' };

  it('does not send a notification if addTransaction is not called', async (t) => {
    const { mailer, send } = createMockMailer(t);
    const notification = new Notification(mockUser, mailer);

    await notification.send();

    assert.equal(send.mock.callCount(), 0);
  });

  it('does not send a notification if empty transactions are provided', async (t) => {
    const { mailer, send } = createMockMailer(t);
    const notification = new Notification(mockUser, mailer);
    notification.addTransactions(mockLeague, []);
    notification.addTransactions(mockLeague, undefined);

    await notification.send();

    assert.equal(send.mock.callCount(), 0);
  });

  it('renders the transactions when calling send', async (t) => {
    const { mailer, send } = createMockMailer(t);
    const notification = new Notification(mockUser, mailer);
    t.mock.method(console, 'log', () => {});
    const mockTransactions = [
      {
        players: [
          {
            destination_team_name: 'Test Team 1',
            name: 'Carson Wentz',
            source_type: 'waivers',
            type: 'add',
          },
          {
            name: 'Alex Smith',
            source_team_name: 'Test Team 1',
            type: 'drop',
          },
        ],
      },
      {
        bid: 7,
        players: [
          {
            destination_team_name: 'Test Team 2',
            name: 'Zach Ertz',
            source_type: 'waivers',
            type: 'add',
          },
          {
            name: 'Jordan Reed',
            source_team_name: 'Test Team 2',
            type: 'drop',
          },
        ],
      },
      {
        players: [
          {
            destination_team_name: 'Test Team 3',
            name: 'Jay Ajayi',
            source_type: 'freeagents',
            type: 'add',
          },
          {
            name: 'James Connor',
            source_team_name: 'Test Team 3',
            type: 'drop',
          },
        ],
      },
      {
        players: [
          {
            name: 'Antonio Brown',
            source_team_name: 'Test Team 4',
            type: 'drop',
          },
        ],
      },
    ];

    notification.addTransactions(mockLeague, mockTransactions);

    await notification.send();

    assert.equal(send.mock.callCount(), 1);
    const mailerArg = send.mock.calls[0].arguments[0];
    assert.equal(
      mailerArg.from,
      'Fantasy Notify <fantasynotify@mail.jesselentz.com>',
    );
    assert.equal(mailerArg.to, 'test@test.com');
    assert.equal(mailerArg.subject, 'New transactions in Test League');
    t.assert.snapshot(mailerArg.html.split('\n'));
  });

  it('creates message with transactions from multiple leagues', async (t) => {
    const { mailer, send } = createMockMailer(t);
    const notification = new Notification(mockUser, mailer);
    t.mock.method(console, 'log', () => {});
    const mockLeague1Transactions = [
      {
        players: [
          {
            destination_team_name: 'Test Team 1',
            name: 'Carson Wentz',
            source_type: 'waivers',
            type: 'add',
          },
          {
            name: 'Alex Smith',
            source_team_name: 'Test Team 1',
            type: 'drop',
          },
        ],
      },
    ];
    notification.addTransactions(mockLeague, mockLeague1Transactions);
    const mockLeague2Transactions = [
      {
        players: [
          {
            destination_team_name: 'Test Team 2',
            name: 'Zach Ertz',
            source_type: 'waivers',
            type: 'add',
          },
          {
            name: 'Jordan Reed',
            source_team_name: 'Test Team 2',
            type: 'drop',
          },
        ],
      },
    ];
    notification.addTransactions({ name: 'League 2' }, mockLeague2Transactions);

    await notification.send();

    const mailerArg = send.mock.calls[0].arguments[0];
    assert.equal(
      mailerArg.subject,
      'New transactions in Test League, League 2',
    );
    t.assert.snapshot(mailerArg.html.split('\n'));
  });
});
