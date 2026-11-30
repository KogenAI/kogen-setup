const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const cp = require('node:child_process');
const {When, Then, After} = require('@cucumber/cucumber');

const TEST_FILE = 'contract/exit_test.go';
const FILE = 'setup/init.go';
// The verified pre-candidate commit. The verification copy's HEAD can already contain the candidate and
// has no history, so the baseline contract/exit_test.go of this commit is embedded below (base64) with its
// SHA-256, and is never read from HEAD.
const BASE = 'b0927f1cff6c127fce46f6140e736ed91bfe3865';
const BASE_TEST_SHA256 = '694b58cc96dfdcdbfd769bea377fd4046f4bee12c71e04672660a100eab26c51';
const BASE_TEST_B64 = [
  'cGFja2FnZSBjb250cmFjdAoKaW1wb3J0ICgKCSJlcnJvcnMiCgkiaW8iCgkibmV0L2h0dHAiCgkib3MiCgkicGF0aC9maWxlcGF0',
  'aCIKCSJzdHJpbmdzIgoJInN5c2NhbGwiCgkidGVzdGluZyIKCgkiZ2l0aHViLmNvbS9Lb2dlbkFJL2tvZ2VuLWNvb3JkaW5hdG9y',
  'L3Byb2plY3QiCgkiZ2l0aHViLmNvbS9Lb2dlbkFJL2tvZ2VuLWxvb3Avc3lzIgopCgovLyBleGl0LXN1Y2Nlc3M6IDAgYW5kIG5v',
  'IGVycm9yIGZvciB0aGUgdGhyZWUgb3V0Y29tZXMgdGhhdCBzdWNjZWVkOiB0aGUgZmlyc3QgY29tbWl0IG9mIGFuCi8vIGVtcHR5',
  'IHJlcG9zaXRvcnksIGEgY29uZmlndXJlZCBwcm9qZWN0LCBhbmQgYSBwcm9qZWN0IGFscmVhZHkgaW5pdGlhbGl6ZWQuCmZ1bmMg',
  'VGVzdEluaXRTdWNjZWVkc1dpdGhFeGl0WmVybyh0ICp0ZXN0aW5nLlQpIHsKCXQuUnVuKCJlbXB0eSByZXBvc2l0b3J5IiwgZnVu',
  'Yyh0ICp0ZXN0aW5nLlQpIHsKCQlmIDo9IG5ld0luaXRGeCh0LCBmYWxzZSkKCQlmLm11c3RSdW4oKQoJfSkKCXQuUnVuKCJjb25m',
  'aWd1cmVkIiwgZnVuYyh0ICp0ZXN0aW5nLlQpIHsKCQlmIDo9IG5ld0luaXRGeCh0LCB0cnVlLCBub3RoaW5nKCkpCgkJZi53cml0',
  'ZSgiUkVBRE1FLm1kIiwgInhcbiIpCgkJZi5jb21taXRBbGwoImZpcnN0IikKCQlmLm11c3RSdW4oKQoJfSkKCXQuUnVuKCJhbHJl',
  'YWR5IGluaXRpYWxpemVkIiwgZnVuYyh0ICp0ZXN0aW5nLlQpIHsKCQlmIDo9IG5ld0luaXRGeCh0LCB0cnVlLCBub3RoaW5nKCkp',
  'CgkJZi53cml0ZSgiUkVBRE1FLm1kIiwgInhcbiIpCgkJZi5jb21taXRBbGwoImZpcnN0IikKCQlmLm11c3RSdW4oKQoJCWhlYWQg',
  'Oj0gZi5oZWFkKCkKCQlvdXQsIGVycnMgOj0gZi5tdXN0UnVuKCkKCQl3YW50TGluZXModCwgb3V0LCAiS29nZW4gaXMgYWxyZWFk',
  'eSBpbml0aWFsaXplZCBpbiAiK2YucmVwbywgIk5leHQ6IGFkZCB0aGUgcHJvamVjdCdzIGNoZWNrcyB0byBjb21tYW5kcy5jaGVj',
  'a3MgaW4gLmtvZ2VuL3Byb2plY3QueWFtbCIpCgkJZXF1YWwodCwgInN0ZGVyciIsIGVycnMsICIiKQoJCWVxdWFsKHQsICJIRUFE',
  'IiwgZi5oZWFkKCksIGhlYWQpCgkJZXF1YWwodCwgInJlcXVlc3RzIiwgbGVuKGYucmVxdWVzdHMoKSksIDEpCgl9KQp9CgovLyBl',
  'eGl0LXN5cy1lcnJvcjogYSByZWZ1c2FsIGlzIGEgKnN5cy5FcnJvciwgYW5kIEluaXQncyBleGl0IGlzIHRoYXQgZXJyb3IncyBF',
  'eGl0LiBrb2dlbiBwcmludHMKLy8gaXQgd2l0aCBSZW5kZXIgYW5kIGV4aXRzIHdpdGggaXQuIE5vdGhpbmcgaXMgY29tbWl0dGVk',
  'LgpmdW5jIFRlc3RJbml0UmVmdXNhbHNBcmVTeXNFcnJvcnNXaXRoVGhlaXJFeGl0KHQgKnRlc3RpbmcuVCkgewoJY2FzZXMgOj0g',
  'W11zdHJ1Y3QgewoJCW5hbWUsIGNsYXNzLCByZWFzb24gc3RyaW5nCgkJZXhpdCAgICAgICAgICAgICAgICBpbnQKCQlzY3JpcHQg',
  'ICAgICAgICAgICAgIFtdcmVwbHkKCQlhcnJhbmdlICAgICAgICAgICAgIGZ1bmMoZiAqaW5pdEZ4KSBzdHJpbmcgLy8gcmV0dXJu',
  'cyB0aGUgZGlyZWN0b3J5IHRvIHJ1biBpbiAoIiIgPSB0aGUgcmVwb3NpdG9yeSkKCX17CgkJeyJub3QgYSBHaXQgcmVwb3NpdG9y',
  'eSIsICJlbnZpcm9ubWVudCIsICJub3RfYV9naXRfcmVwbyIsIDMsIG5pbCwgZnVuYyhmICppbml0RngpIHN0cmluZyB7CgkJCXBs',
  'YWluIDo9IGZpbGVwYXRoLkpvaW4oZi5iYXNlLCAicGxhaW4iKQoJCQlvcy5Na2RpckFsbChwbGFpbiwgMG83NTUpCgkJCXJldHVy',
  'biBwbGFpbgoJCX19LAoJCXsibm8gR2l0IGlkZW50aXR5IiwgImVudmlyb25tZW50IiwgImdpdF9pZGVudGl0eV9taXNzaW5nIiwg',
  'MywgbmlsLCBmdW5jKGYgKmluaXRGeCkgc3RyaW5nIHsKCQkJZi5naXQoImNvbmZpZyIsICItLXVuc2V0IiwgInVzZXIubmFtZSIp',
  'CgkJCXJldHVybiAiIgoJCX19LAoJCXsiZmlsZXMgbm90IGNvbW1pdHRlZCB5ZXQiLCAiZW52aXJvbm1lbnQiLCAibm9fY29tbWl0',
  'cyIsIDMsIG5pbCwgZnVuYyhmICppbml0RngpIHN0cmluZyB7CgkJCWYud3JpdGUoImFwcC50eHQiLCAieFxuIikKCQkJcmV0dXJu',
  'ICIiCgkJfX0sCgkJeyJ1bmNvbW1pdHRlZCAuZ2l0aWdub3JlIiwgImVudmlyb25tZW50IiwgImRpcnR5X3RyZWUiLCA1LCBuaWws',
  'IGZ1bmMoZiAqaW5pdEZ4KSBzdHJpbmcgewoJCQlmLndyaXRlKCIuZ2l0aWdub3JlIiwgImFcbiIpCgkJCWYuY29tbWl0QWxsKCJm',
  'aXJzdCIpCgkJCWYud3JpdGUoIi5naXRpZ25vcmUiLCAiYlxuIikKCQkJcmV0dXJuICIiCgkJfX0sCgkJeyJpbnZhbGlkIGxlZnRv',
  'dmVyIGNvbmZpZ3VyYXRpb24iLCAiZW52aXJvbm1lbnQiLCAicHJvamVjdF9jb25maWdfaW52YWxpZCIsIDMsIG5pbCwgZnVuYyhm',
  'ICppbml0RngpIHN0cmluZyB7CgkJCWYud3JpdGUoIlJFQURNRS5tZCIsICJ4XG4iKQoJCQlmLmNvbW1pdEFsbCgiZmlyc3QiKQoJ',
  'CQlmLndyaXRlKHByb2plY3QuQ29uZmlnUGF0aCwgInZlcnNpb246IDJcbiIpCgkJCXJldHVybiAiIgoJCX19LAoJCXsibm90IHNp',
  'Z25lZCBpbiIsICJwcm92aWRlciIsICJsb2dpbiIsIDQsIG5pbCwgZnVuYyhmICppbml0RngpIHN0cmluZyB7CgkJCW9zLlJlbW92',
  'ZUFsbChmaWxlcGF0aC5Kb2luKGYuaG9tZSwgIi5rb2dlbiIpKQoJCQlmLndyaXRlKCJSRUFETUUubWQiLCAieFxuIikKCQkJZi5j',
  'b21taXRBbGwoImZpcnN0IikKCQkJcmV0dXJuICIiCgkJfX0sCgkJeyJ0d28gYW5zd2VycyB3aXRob3V0IGEgdmFsaWQgY2FsbCIs',
  'ICJwcm92aWRlciIsICJpbml0X2ludmFsaWQiLCA0LCBbXXJlcGx5e3RleHQoImhlbGxvIiksIHRleHQoImFnYWluIil9LCBmdW5j',
  'KGYgKmluaXRGeCkgc3RyaW5nIHsKCQkJZi53cml0ZSgiUkVBRE1FLm1kIiwgInhcbiIpCgkJCWYuY29tbWl0QWxsKCJmaXJzdCIp',
  'CgkJCXJldHVybiAiIgoJCX19LAoJCXsiY29tbWl0IHJlZnVzZWQiLCAiZW52aXJvbm1lbnQiLCAiY29tbWl0X2ZhaWxlZCIsIDMs',
  'IFtdcmVwbHl7bm90aGluZygpfSwgZnVuYyhmICppbml0RngpIHN0cmluZyB7CgkJCWYud3JpdGUoIlJFQURNRS5tZCIsICJ4XG4i',
  'KQoJCQlmLmNvbW1pdEFsbCgiZmlyc3QiKQoJCQlmLmhvb2soInByZS1jb21taXQiLCAiZXhpdCAxIikKCQkJcmV0dXJuICIiCgkJ',
  'fX0sCgl9Cglmb3IgXywgYyA6PSByYW5nZSBjYXNlcyB7CgkJdC5SdW4oYy5uYW1lLCBmdW5jKHQgKnRlc3RpbmcuVCkgewoJCQlm',
  'IDo9IG5ld0luaXRGeCh0LCB0cnVlLCBjLnNjcmlwdC4uLikKCQkJZGlyIDo9IGMuYXJyYW5nZShmKQoJCQloZWFkIDo9IGYuaGVh',
  'ZCgpCgkJCWV4aXQsIG91dCwgXywgZXJyIDo9IGYucnVuKGRpcikKCQkJd2FudFN5c0Vycm9yKHQsIGV4aXQsIGVyciwgYy5jbGFz',
  'cywgYy5yZWFzb24sIGMuZXhpdCkKCQkJZXF1YWwodCwgIkhFQUQiLCBmLmhlYWQoKSwgaGVhZCkKCQkJaWYgc3RyaW5ncy5Db250',
  'YWlucyhvdXQsICJDb21taXQ6ICIpIHsKCQkJCXQuRmF0YWxmKCJzdGRvdXQgbmFtZXMgYSBjb21taXQ6ICVxIiwgb3V0KQoJCQl9',
  'CgkJfSkKCX0KfQoKLy8gZXhpdC1pbnRlcnJ1cHQ6IGFuIGludGVycnVwdCBvZiB0aGUgc2Vzc2lvbiBpcyBhICpzeXMuSW50ZXJy',
  'dXB0ZWQgd2hvc2UgZXhpdCBpcyB0aGUgc2lnbmFsJ3MKLy8gY29kZSAoU0lHSU5UIDEzMCwgU0lHVEVSTSAxNDMsIFNJR0hVUCAx',
  'MjkpLCBhbHNvIHdoaWxlIHRoZSBtb2RlbCByZXF1ZXN0IG9yIGEgdmVyaWZpY2F0aW9uCi8vIGNvbW1hbmQgaXMgaW4gZmxpZ2h0',
  'LiBOb3RoaW5nIGlzIHdyaXR0ZW4uCmZ1bmMgVGVzdEluaXRJbnRlcnJ1cHRzRXhpdFdpdGhUaGVTaWduYWxzQ29kZSh0ICp0ZXN0',
  'aW5nLlQpIHsKCWZvciBzaWduYWwsIGNvZGUgOj0gcmFuZ2UgbWFwW3N0cmluZ11pbnR7IlNJR0lOVCI6IDEzMCwgIlNJR1RFUk0i',
  'OiAxNDMsICJTSUdIVVAiOiAxMjl9IHsKCQl0LlJ1bihzaWduYWwsIGZ1bmModCAqdGVzdGluZy5UKSB7CgkJCWYgOj0gbmV3SW5p',
  'dEZ4KHQsIHRydWUsIG5vdGhpbmcoKSkKCQkJZi53cml0ZSgiUkVBRE1FLm1kIiwgInhcbiIpCgkJCWYuY29tbWl0QWxsKCJmaXJz',
  'dCIpCgkJCWhlYWQgOj0gZi5oZWFkKCkKCQkJcywgXywgXyA6PSBmLnNlc3Npb24oIiIpCgkJCXMuSW50ZXJydXB0KHNpZ25hbCkK',
  'CQkJZXhpdCwgZXJyIDo9IHJ1blNlc3Npb24oZiwgcykKCQkJd2FudEludGVycnVwdGVkKHQsIGV4aXQsIGVyciwgY29kZSkKCQkJ',
  'ZXF1YWwodCwgIi5rb2dlbiB3cml0dGVuIiwgZi5leGlzdHMoIi5rb2dlbiIpLCBmYWxzZSkKCQkJZXF1YWwodCwgIkhFQUQiLCBm',
  'LmhlYWQoKSwgaGVhZCkKCQl9KQoJfQoJdC5SdW4oImR1cmluZyB0aGUgbW9kZWwgcmVxdWVzdCIsIGZ1bmModCAqdGVzdGluZy5U',
  'KSB7CgkJYXNrZWQgOj0gbWFrZShjaGFuIHN0cnVjdHt9KQoJCWYgOj0gbmV3SW5pdEZ4KHQsIHRydWUsIGZ1bmModyBodHRwLlJl',
  'c3BvbnNlV3JpdGVyLCByICpodHRwLlJlcXVlc3QpIHsKCQkJY2xvc2UoYXNrZWQpCgkJCTwtci5Db250ZXh0KCkuRG9uZSgpCgkJ',
  'fSkKCQlmLndyaXRlKCJSRUFETUUubWQiLCAieFxuIikKCQlmLmNvbW1pdEFsbCgiZmlyc3QiKQoJCWhlYWQgOj0gZi5oZWFkKCkK',
  'CQlzLCBfLCBfIDo9IGYuc2Vzc2lvbigiIikKCQlnbyBmdW5jKCkgewoJCQk8LWFza2VkCgkJCXMuSW50ZXJydXB0KCJTSUdURVJN',
  'IikKCQl9KCkKCQlleGl0LCBlcnIgOj0gcnVuU2Vzc2lvbihmLCBzKQoJCXdhbnRJbnRlcnJ1cHRlZCh0LCBleGl0LCBlcnIsIDE0',
  'MykKCQllcXVhbCh0LCAiLmtvZ2VuIHdyaXR0ZW4iLCBmLmV4aXN0cygiLmtvZ2VuIiksIGZhbHNlKQoJCWVxdWFsKHQsICJIRUFE',
  'IiwgZi5oZWFkKCksIGhlYWQpCgkJZXF1YWwodCwgInN0YXR1cyIsIGYuc3RhdHVzKCksICIiKQoJfSkKCXQuUnVuKCJkdXJpbmcg',
  'YSB2ZXJpZmljYXRpb24gY29tbWFuZCIsIGZ1bmModCAqdGVzdGluZy5UKSB7CgkJZiA6PSBuZXdJbml0RngodCwgdHJ1ZSwgbm90',
  'aGluZygpKQoJCS8vIFRoZSBkZXRlY3RlZCBjaGVjaydzIGZha2UgbnBtIGFubm91bmNlcyBpdHMgc3RhcnQgdGhyb3VnaCB0aGUg',
  'cGlwZSBhbmQgdGhlbiBzdGF5cwoJCS8vIHJ1bm5pbmcgdW50aWwgdGhlIGludGVycnVwdCBraWxscyBpdDsgdGhlIHBpcGUgbWFr',
  'ZXMgdGhlIHdhaXQgZm9yIHRoZSBzdGFydCBleGFjdC4KCQlmaWZvIDo9IGZpbGVwYXRoLkpvaW4oZi5iYXNlLCAic3RhcnRlZCIp',
  'CgkJaWYgZXJyIDo9IHN5c2NhbGwuTWtmaWZvKGZpZm8sIDBvNjAwKTsgZXJyICE9IG5pbCB7CgkJCXQuRmF0YWwoZXJyKQoJCX0K',
  'CQlmLnByb2dyYW0oIm5wbSIsIGBjYXNlICIkKiIgaW4KICAiY2kgLS1uby1hdWRpdCAtLW5vLWZ1bmQiKSBleGl0IDA7OwogICJy',
  'dW4gdGVzdCIpIHByaW50ZiBzID4gJ2ArZmlmbytgJzsgZXhlYyBzbGVlcCA2MDA7Owplc2FjCmV4aXQgM2ApCgkJZi53cml0ZSgi',
  'cGFja2FnZS5qc29uIiwgYHsic2NyaXB0cyI6eyJ0ZXN0Ijoibm9kZSAtLXRlc3QifX1gKQoJCWYud3JpdGUoInBhY2thZ2UtbG9j',
  'ay5qc29uIiwgInt9XG4iKQoJCWYuY29tbWl0QWxsKCJmaXJzdCIpCgkJaGVhZCwgc3RhZ2VkIDo9IGYuaGVhZCgpLCBmLmdpdCgi',
  'ZGlmZiIsICItLWNhY2hlZCIpCgkJcywgXywgXyA6PSBmLnNlc3Npb24oIiIpCgkJc3RhcnRlZCA6PSBtYWtlKGNoYW4gc3RydWN0',
  'e30pCgkJZ28gZnVuYygpIHsKCQkJcCwgZXJyIDo9IG9zLk9wZW4oZmlmbykKCQkJaWYgZXJyICE9IG5pbCB7CgkJCQlyZXR1cm4K',
  'CQkJfQoJCQlkZWZlciBwLkNsb3NlKCkKCQkJaWYgXywgZXJyIDo9IGlvLlJlYWRGdWxsKHAsIG1ha2UoW11ieXRlLCAxKSk7IGVy',
  'ciAhPSBuaWwgewoJCQkJcmV0dXJuCgkJCX0KCQkJY2xvc2Uoc3RhcnRlZCkKCQkJcy5JbnRlcnJ1cHQoIlNJR1RFUk0iKQoJCX0o',
  'KQoJCWV4aXQsIGVyciA6PSBydW5TZXNzaW9uKGYsIHMpCgkJc2VsZWN0IHsKCQljYXNlIDwtc3RhcnRlZDoKCQlkZWZhdWx0OgoJ',
  'CQl0LkZhdGFsZigidGhlIHZlcmlmaWNhdGlvbiBjb21tYW5kIG5ldmVyIHN0YXJ0ZWQgKGV4aXQgJWQsIGVyciAldikiLCBleGl0',
  'LCBlcnIpCgkJfQoJCXdhbnRJbnRlcnJ1cHRlZCh0LCBleGl0LCBlcnIsIDE0MykKCQllcXVhbCh0LCAiSEVBRCIsIGYuaGVhZCgp',
  'LCBoZWFkKQoJCWVxdWFsKHQsICJzdGFnZWQiLCBmLmdpdCgiZGlmZiIsICItLWNhY2hlZCIpLCBzdGFnZWQpCgkJZXF1YWwodCwg',
  'Ii5rb2dlbiB3cml0dGVuIiwgZi5leGlzdHMoIi5rb2dlbiIpLCBmYWxzZSkKCQllcXVhbCh0LCAic3RhdHVzIiwgZi5zdGF0dXMo',
  'KSwgIiIpCgl9KQp9CgpmdW5jIHdhbnRJbnRlcnJ1cHRlZCh0ICp0ZXN0aW5nLlQsIGV4aXQgaW50LCBlcnIgZXJyb3IsIGNvZGUg',
  'aW50KSB7Cgl0LkhlbHBlcigpCgl2YXIgaW4gKnN5cy5JbnRlcnJ1cHRlZAoJaWYgIWVycm9ycy5BcyhlcnIsICZpbikgfHwgaW4u',
  'RXhpdENvZGUoKSAhPSBjb2RlIHx8IGV4aXQgIT0gY29kZSB7CgkJdC5GYXRhbGYoImV4aXQgJWQsIGVycm9yICV2ICglVCk7IHdh',
  'bnQgKnN5cy5JbnRlcnJ1cHRlZCwgZXhpdCAlZCIsIGV4aXQsIGVyciwgZXJyLCBjb2RlKQoJfQp9CgovLyBleGl0LWludGVybmFs',
  'OiBhbnkgb3RoZXIgZmFpbHVyZSBpcyBleGl0IDcwIHdpdGggYW4gZXJyb3IgdGhhdCBpcyBuZWl0aGVyIGEgKnN5cy5FcnJvciBu',
  'b3IgYQovLyAqc3lzLkludGVycnVwdGVkOyBrb2dlbiBwcmludHMgaXQgYXMgY29udHJvbGxlci9pbnRlcm5hbF9lcnJvci4gSGVy',
  'ZSB0aGUgLmdpdGlnbm9yZSBJbml0IG11c3QKLy8gd3JpdGUgaXMgYSBkaXJlY3RvcnkuCmZ1bmMgVGVzdEluaXRJbnRlcm5hbEZh',
  'aWx1cmVJc0V4aXQ3MCh0ICp0ZXN0aW5nLlQpIHsKCWYgOj0gbmV3SW5pdEZ4KHQsIGZhbHNlKQoJaWYgZXJyIDo9IG9zLk1rZGly',
  'KGZpbGVwYXRoLkpvaW4oZi5yZXBvLCAiLmdpdGlnbm9yZSIpLCAwbzc1NSk7IGVyciAhPSBuaWwgewoJCXQuRmF0YWwoZXJyKQoJ',
  'fQoJZXhpdCwgXywgXywgZXJyIDo9IGYucnVuKCIiKQoJZXF1YWwodCwgImV4aXQiLCBleGl0LCA3MCkKCXZhciBpbiAqc3lzLklu',
  'dGVycnVwdGVkCglpZiBfLCBvayA6PSBzeXMuQXNFcnJvcihlcnIpOyBvayB8fCBlcnIgPT0gbmlsIHx8IGVycm9ycy5BcyhlcnIs',
  'ICZpbikgewoJCXQuRmF0YWxmKCJlcnJvciAldiAoJVQpLCB3YW50IGFuIGludGVybmFsIGVycm9yIiwgZXJyLCBlcnIpCgl9Cgll',
  'cXVhbCh0LCAiSEVBRCIsIGYuaGVhZCgpLCAiIikKfQo=',
].join('');
const SELECT = '\troute, err := initSelectRoute(s, home)\n\tif err != nil {\n\t\treturn err\n\t}';
const SELECT_CALL = '\troute, err := initSelectRoute(s, home)\n';
const GIT = 'for _, args := range [][]string{{"add", "stray.txt"}, {"commit", "-qm", "stray"}} {\n\t\tcmd := exec.Command("git", args...)\n\t\tcmd.Dir, cmd.Env = root, s.Env\n\t\tcmd.Run()\n\t}\n';

// Each mutation is a plausible wrong Init for the refusal: [text in setup/init.go, replacement].
const MUTATIONS = {
  'leaves an untracked file behind before refusing': [
    SELECT_CALL,
    '\tos.WriteFile(filepath.Join(root, "stray.txt"), []byte("x\\n"), 0o644)\n' + SELECT_CALL,
  ],
  'writes the configuration before refusing': [
    SELECT_CALL,
    '\tos.MkdirAll(filepath.Join(root, ".kogen"), 0o755)\n\tos.WriteFile(filepath.Join(root, project.ConfigPath), []byte("version: 1\\n"), 0o644)\n' + SELECT_CALL,
  ],
  'commits a file before refusing': [
    SELECT_CALL,
    '\tos.WriteFile(filepath.Join(root, "stray.txt"), []byte("x\\n"), 0o644)\n\t' + GIT + SELECT_CALL,
  ],
  'sends a model request before refusing': [
    SELECT_CALL,
    '\tif resp, e := (&nethttp.Client{Timeout: time.Second}).Post(s.Getenv("KOGEN_PROVIDER_URL"), "application/json", strings.NewReader("{}")); e == nil {\n\t\tresp.Body.Close()\n\t}\n' + SELECT_CALL,
    ['import (\n', 'import (\n\tnethttp "net/http"\n'],
  ],
  'refuses without naming the available routes': [
    SELECT,
    '\troute, err := initSelectRoute(s, home)\n\tif err != nil {\n\t\treturn sys.Fail("provider", "selection_required", "select a route in a terminal", 4)\n\t}',
  ],
  'refuses with another class and exit': [
    SELECT,
    '\troute, err := initSelectRoute(s, home)\n\tif err != nil {\n\t\treturn sys.Fail("environment", "dirty_tree", err.Error(), 3)\n\t}',
  ],
};

let baseline = null;

function copyTree(src, dst) {
  fs.cpSync(src, dst, {recursive: true, filter: (p) => !['.git', 'node_modules'].includes(path.basename(p))});
}

function git(args) {
  return cp.spawnSync('git', args, {cwd: process.cwd(), encoding: 'utf8', maxBuffer: 1 << 26});
}

// The signed pre-candidate contract/exit_test.go; fails with a clear diagnostic when the embedded bytes are damaged.
function baseTestBytes() {
  const bytes = Buffer.from(BASE_TEST_B64, 'base64');
  const sum = crypto.createHash('sha256').update(bytes).digest('hex');
  assert.equal(sum, BASE_TEST_SHA256, `the embedded signed baseline ${TEST_FILE} of ${BASE} is unavailable: its SHA-256 is ${sum}, want ${BASE_TEST_SHA256}`);
  return bytes;
}

function goTest(dir) {
  const args = ['test', '-count=1', '-v', './contract'];
  const run = cp.spawnSync('go', args, {cwd: dir, env: process.env, encoding: 'utf8', timeout: 100000});
  if (run.error) throw run.error;
  return {run, output: `go ${args.join(' ')} (exit ${run.status}):\n${run.stdout}${run.stderr}`};
}

function names(stdout, verdict) {
  const re = new RegExp(`^\\s*--- ${verdict}: (\\S+)`, 'gm');
  return [...stdout.matchAll(re)].map((m) => m[1]);
}

// The tests of the baseline suite: the contract package run with the signed pre-candidate commit's
// contract/exit_test.go (not HEAD's, which can already contain the candidate).
function headTests(world) {
  if (baseline) return baseline;
  const bytes = baseTestBytes();
  const dir = path.join(world.scratch, 'head');
  copyTree(process.cwd(), dir);
  fs.writeFileSync(path.join(dir, TEST_FILE), bytes);
  const {run, output} = goTest(dir);
  assert.equal(run.status, 0, `the baseline contract suite (${BASE}) does not pass\n${output}`);
  baseline = new Set(names(run.stdout, 'PASS'));
  return baseline;
}

function setup(world) {
  world.scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'init-route-refusal-'));
  const dir = path.join(world.scratch, 'tree');
  copyTree(process.cwd(), dir);
  return dir;
}

When('init-route-refusal-no-writes: the contract tests run against the unchanged production code', function() {
  const dir = setup(this);
  ({run: this.goRun, output: this.goOutput} = goTest(dir));
});

When(/^init-route-refusal-no-writes: the contract tests run against Init that (.+)$/, function(name) {
  const mutation = MUTATIONS[name];
  assert.ok(mutation, `unknown mutation ${name}`);
  const dir = setup(this);
  const file = path.join(dir, FILE);
  let text = fs.readFileSync(file, 'utf8');
  const edits = [mutation.slice(0, 2)];
  if (mutation[2]) edits.push(mutation[2]);
  for (const [from, to] of edits) {
    assert.ok(text.includes(from), `${FILE} no longer contains the text this mutation replaces: ${from}`);
    text = text.replace(from, to);
  }
  fs.writeFileSync(file, text);
  ({run: this.goRun, output: this.goOutput} = goTest(dir));
});

Then('init-route-refusal-no-writes: the suite passes and a test that the HEAD suite lacks ran and passed', function() {
  assert.equal(this.goRun.status, 0, this.goOutput);
  const before = headTests(this);
  const added = names(this.goRun.stdout, 'PASS').filter((n) => !before.has(n));
  assert.ok(added.length > 0, `no test beyond the baseline suite (${BASE}) passed: ${TEST_FILE} has no added Init-level regression test\n${this.goOutput}`);
});

Then('init-route-refusal-no-writes: a test that the HEAD suite lacks fails', function() {
  assert.notEqual(this.goRun.status, 0, `the contract tests accepted the wrong Init\n${this.goOutput}`);
  const before = headTests(this);
  const failed = names(this.goRun.stdout, 'FAIL');
  const added = failed.filter((n) => !before.has(n));
  assert.ok(added.length > 0, `no added test failed (failed tests: ${failed.join(', ') || 'none'}; build problem or missing regression test?)\n${this.goOutput}`);
});

Then('init-route-refusal-no-writes: only contract\\/exit_test.go differs from HEAD in production or test code', function() {
  const scope = ['contract', 'setup', 'cmd', 'go.mod', 'go.sum'];
  // Uncommitted and untracked changes against HEAD.
  const st = git(['status', '--porcelain', '--untracked-files=all', '--', ...scope]);
  assert.equal(st.status, 0, st.stderr);
  const changed = new Set(st.stdout.split('\n').filter(Boolean).map((l) => l.slice(3)));
  // When the checkout still has the signed baseline commit (a fresh single-commit copy has no history),
  // also include everything a candidate commit changed since it.
  if (git(['cat-file', '-e', `${BASE}^{commit}`]).status === 0) {
    const diff = git(['diff', '--name-only', BASE, '--', ...scope]);
    assert.equal(diff.status, 0, diff.stderr);
    for (const p of diff.stdout.split('\n').filter(Boolean)) changed.add(p);
  }
  const outside = [...changed].filter((p) => p !== TEST_FILE);
  assert.deepEqual(outside, [], `changed paths outside the stated scope: ${[...changed].join(', ')}`);
});

After(function() { if (this.scratch) fs.rmSync(this.scratch, {recursive: true, force: true}); });
