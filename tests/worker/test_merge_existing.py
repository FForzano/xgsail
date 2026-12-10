"""A multi-file upload merges each file into what is already processed. A failed
read of that earlier output must never be taken for "nothing there yet", or the
write that follows replaces the stored records with only the new ones."""

import io
import json
import sys
import types

import pytest

# Same stub as test_watch_parsing.py: handler.py builds an S3 client at import.
sys.modules['boto3'] = types.SimpleNamespace(client=lambda *a, **k: None)

import handler as h  # noqa: E402


class _S3Error(Exception):
    def __init__(self, code):
        super().__init__(code)
        self.response = {'Error': {'Code': code}}


def _s3(outcome):
    def get_object(**_kwargs):
        if isinstance(outcome, Exception):
            raise outcome
        return {'Body': io.BytesIO(json.dumps(outcome).encode('utf-8'))}
    return types.SimpleNamespace(get_object=get_object)


def test_merge_dedupes_and_sorts_by_timestamp(monkeypatch):
    monkeypatch.setattr(h, 's3', _s3([{'t': '2'}, {'t': '1'}]))
    merged = h._merge_with_existing('b', 'k', [{'t': '3'}, {'t': '1'}, {'t': ''}])
    assert [r['t'] for r in merged] == ['1', '2', '3']


@pytest.mark.parametrize('code', ['NoSuchKey', '404', 'AccessDenied'])
def test_missing_output_starts_empty(monkeypatch, code):
    # AWS answers AccessDenied for a missing key without s3:ListBucket.
    monkeypatch.setattr(h, 's3', _s3(_S3Error(code)))
    assert h._merge_with_existing('b', 'k', [{'t': '1'}]) == [{'t': '1'}]


@pytest.mark.parametrize('error', [_S3Error('SlowDown'), ConnectionError('reset')])
def test_unreadable_output_is_never_overwritten(monkeypatch, error):
    monkeypatch.setattr(h, 's3', _s3(error))
    with pytest.raises(type(error)):
        h._merge_with_existing('b', 'k', [{'t': '1'}])
