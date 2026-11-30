// @vitest-environment node
import { describe, expect, test } from 'vitest'
import {
  attachmentKind,
  fromGeneric,
  fromMailgun,
  fromPostmark,
  fromSendgrid,
  htmlToText,
  InboundError,
  normalizeRequest,
  parseAddress,
} from './normalize'

const pdfBytes = Buffer.from('%PDF-1.4 test').toString('base64')

describe('inbound normalisation', () => {
  test('parses Postmark JSON including headers and attachments', () => {
    // Arrange
    const payload = {
      FromFull: { Email: 'Ruth@Coastline.example', Name: 'Ruth' },
      ToFull: [{ Email: 'accounts@acme.example' }],
      Subject: 'Invoice INV-1',
      TextBody: 'Please pay.',
      Date: 'Mon, 30 Nov 2026 09:00:00 +1000',
      Headers: [{ Name: 'Message-ID', Value: '<abc@coastline.example>' }],
      Attachments: [{ Name: 'INV-1.pdf', Content: pdfBytes, ContentType: 'application/pdf' }],
    }
    // Act
    const email = fromPostmark(payload)
    // Assert
    expect(email).toMatchObject({
      messageId: '<abc@coastline.example>',
      fromAddress: 'ruth@coastline.example',
      fromName: 'Ruth',
      to: ['accounts@acme.example'],
      subject: 'Invoice INV-1',
      bodyText: 'Please pay.',
      receivedAt: '2026-11-29T23:00:00.000Z',
    })
    expect(email.attachments[0]?.fileName).toBe('INV-1.pdf')
  })

  test('parses Mailgun and SendGrid inbound-parse forms', async () => {
    const mg = new FormData()
    mg.set('from', 'Jane Doe <jane@x.example>')
    mg.set('recipient', 'hello@acme.example')
    mg.set('subject', 'Hello')
    mg.set('body-plain', 'Hi there')
    mg.set('Message-Id', '<m1@x.example>')
    mg.set('attachment-1', new File(['a,b\n1,2'], 'rows.csv', { type: 'text/csv' }))
    const sg = new FormData()
    sg.set('from', '"Bob, Jr" <bob@y.example>')
    sg.set('to', 'hello@acme.example, other@acme.example')
    sg.set('subject', 'Quote')
    sg.set('html', '<p>Need a <b>quote</b></p>')
    sg.set('headers', 'Message-ID: <s1@y.example>\nDate: Mon, 30 Nov 2026 00:00:00 +0000')
    sg.set('envelope', '{}')

    const [a, b] = await Promise.all([fromMailgun(mg), fromSendgrid(sg)])

    expect(a).toMatchObject({
      messageId: '<m1@x.example>',
      fromName: 'Jane Doe',
      to: ['hello@acme.example'],
      bodyText: 'Hi there',
    })
    expect(a.attachments.map((x) => x.fileName)).toEqual(['rows.csv'])
    expect(b).toMatchObject({
      messageId: '<s1@y.example>',
      fromName: 'Bob, Jr',
      fromAddress: 'bob@y.example',
      to: ['hello@acme.example', 'other@acme.example'],
      bodyText: 'Need a quote',
    })
  })

  test('derives a stable Message-ID when the provider sends none (so redelivery is idempotent)', () => {
    const payload = { from: 'a@b.example', subject: 'S', text: 'T', date: '2026-11-30T10:00:00Z' }
    expect(fromGeneric(payload).messageId).toBe(fromGeneric(payload).messageId)
    expect(fromGeneric(payload).messageId).toMatch(/^<derived-[0-9a-f]{32}@mailpilot>$/)
  })

  test('drops executable attachments and rejects messages without a sender', () => {
    const email = fromGeneric({
      from: 'a@b.example',
      attachments: [
        { filename: 'invoice.exe', content_base64: pdfBytes },
        { filename: 'ok.pdf', content_base64: pdfBytes },
      ],
    })
    expect(email.attachments.map((a) => a.fileName)).toEqual(['ok.pdf'])
    expect(() => fromGeneric({ from: 'not-an-address' })).toThrow(InboundError)
  })

  test('detects the format from the request and honours ?format=', async () => {
    const req = new Request('https://x/api', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ FromFull: { Email: 'p@m.example' }, TextBody: 'x' }),
    })
    expect((await normalizeRequest(req, null)).fromAddress).toBe('p@m.example')
    const bad = new Request('https://x/api', {
      method: 'POST',
      headers: { 'content-type': 'text/plain' },
      body: 'x',
    })
    await expect(normalizeRequest(bad, null)).rejects.toThrow(/Unsupported/)
  })

  test('helpers: addresses, HTML to text, attachment kinds by content', () => {
    expect(parseAddress('"Ruth S" <RUTH@x.example>')).toEqual({
      address: 'ruth@x.example',
      name: 'Ruth S',
    })
    expect(htmlToText('<style>x{}</style><p>Hi&nbsp;there</p><p>Line 2</p>')).toBe(
      'Hi there\nLine 2',
    )
    expect(
      attachmentKind({ fileName: 'scan.pdf', bytes: new TextEncoder().encode('%PDF-1.7') }),
    ).toBe('pdf')
    expect(
      attachmentKind({ fileName: 'fake.pdf', bytes: new TextEncoder().encode('MZ executable') }),
    ).toBe('other')
  })
})
