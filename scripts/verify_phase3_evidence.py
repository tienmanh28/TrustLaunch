#!/usr/bin/env python3
"""Verify retained Phase 3 bytes offline; report acceptance separately from integrity."""
import argparse
import hashlib
import io
import json
from pathlib import Path, PurePosixPath
import tarfile
import zipfile


class EvidenceError(ValueError):
    pass


def digest(data):
    return hashlib.sha256(data).hexdigest()


def evidence_path(root, name):
    """All indexed paths are relative to the explicitly selected evidence root."""
    relative = PurePosixPath(name)
    if relative.is_absolute() or '..' in relative.parts or '\\' in name:
        raise EvidenceError(f'Unsafe evidence path: {name}')
    path = (root / name).resolve()
    if not path.is_relative_to(root.resolve()):
        raise EvidenceError(f'Evidence symlink escapes selected root: {name}')
    return path


def verified_bytes(root, item):
    path = evidence_path(root, item['path'])
    try:
        data = path.read_bytes()
    except OSError as error:
        raise EvidenceError(f'Missing/unreadable evidence: {item["path"]}') from error
    if digest(data) != item['sha256'] or len(data) != item['bytes']:
        raise EvidenceError(f'Evidence bytes changed: {item["path"]}')
    return data


def checked_member(name, data, expected):
    if name not in expected:
        raise EvidenceError(f'Unexpected package member: {name}')
    item = expected[name]
    if digest(data) != item['sha256'] or len(data) != item['bytes']:
        raise EvidenceError(f'Packaged bytes changed: {name}')


def verify_preview(path, expected):
    with zipfile.ZipFile(path) as archive:
        names = [item.filename for item in archive.infolist()]
        if len(names) != len(set(names)) or set(names) != set(expected):
            raise EvidenceError('Preview ZIP has missing, duplicate or extra members')
        for item in archive.infolist():
            if item.file_size != expected[item.filename]['bytes']:
                raise EvidenceError(f'Unexpected unpacked asset size: {item.filename}')
            checked_member(item.filename, archive.read(item), expected)
    return len(names)


def verify_source_package(source, manifest_bytes, manifest):
    expected = dict(manifest['sourceFiles'])
    expected.update({'frontend/dist/' + name: item for name, item in manifest['assetFiles'].items()})
    expected['RELEASE-MANIFEST.json'] = {'sha256': digest(manifest_bytes), 'bytes': len(manifest_bytes)}
    archive = (tarfile.open(source, 'r:gz') if isinstance(source, (str, Path))
               else tarfile.open(fileobj=source, mode='r:gz'))
    with archive:
        members = archive.getmembers()
        names = [item.name for item in members]
        if len(names) != len(set(names)) or set(names) != set(expected):
            raise EvidenceError('Source archive has missing, duplicate or extra members')
        for item in members:
            if not item.isfile() or item.size != expected[item.name]['bytes']:
                raise EvidenceError(f'Unexpected source archive entry: {item.name}')
            checked_member(item.name, archive.extractfile(item).read(), expected)
    return {'sources': len(manifest['sourceFiles']), 'assets': len(manifest['assetFiles'])}


def acceptance(records):
    """A hash match, data parity or successful build cannot supply missing provenance."""
    latest = records['latest-status']
    provenance = records['provenance-gap']
    current = records['settled-status']
    gaps = records['procedure-gaps']
    independent = provenance.get('independencePASS') is True
    g1 = 'PASS' if independent and latest.get('G1') == 'PASS' else 'BLOCKED'
    owner_accepted = latest.get('ownerDecision', {}).get('granted') is True
    g7 = 'PASS' if (g1 == 'PASS' and owner_accepted and latest.get('G7') == 'PASS'
                    and gaps.get('ownerDecisionNeeded') is False) else 'BLOCKED'
    return {
        'G1': g1,
        'G2_G6': 'PASS' if current.get('G2_G6') == 'PASS_REUSED_ACCEPTED_SCOPE' else 'PARTIAL',
        'G7': g7,
        'Phase3': 'PASS' if g1 == g7 == 'PASS' and current.get('G2_G6') == 'PASS_REUSED_ACCEPTED_SCOPE' else 'PARTIAL',
        'independentProvenanceRecorded': independent,
        'finalOwnerAcceptanceRecorded': owner_accepted,
        'retainedProcedureGapCount': len(gaps.get('gaps', [])),
        'scope': 'Recorded original acceptance only; no new approval, waiver or deployment claim',
    }


def revised_acceptance(records, bodies):
    """Recognize the later recorded scope decision without changing original gates."""
    required = {'revised-amendment', 'revised-owner-source', 'revised-parent-approval',
                'revised-decision-package', 'g7-manifest', 'g7-preview'}
    if not required.issubset(bodies):
        return {'status': 'BLOCKED', 'reason': 'No complete later revised-scope approval binding'}
    amendment = records['revised-amendment']
    approval = records['revised-parent-approval']
    source = bodies['revised-owner-source'].decode('utf-8')
    amendment_hash = digest(bodies['revised-amendment'])
    bound = (
        amendment.get('id') == 'P3-OPTION-B-20261027-v1'
        and approval.get('status') == 'EXPLICIT_OWNER_APPROVAL_RECORDED'
        and approval.get('transitionAmendmentSHA256') == amendment_hash
        and approval.get('approvalEvidenceSHA256') == digest(bodies['revised-owner-source'])
        and approval.get('decisionPackageSHA256') == digest(bodies['revised-decision-package'])
        and amendment.get('preview', {}).get('manifestSHA256') == digest(bodies['g7-manifest'])
        and amendment.get('preview', {}).get('zipSHA256') == digest(bodies['g7-preview'])
        and isinstance(approval.get('decisionId'), str)
        and all(text in source for text in ['PHÊ DUYỆT', amendment['id'], amendment_hash,
                                            approval['decisionId'], approval['decisionPackageSHA256'],
                                            'Tôi chấp nhận phạm vi nghiệm thu điều chỉnh', 'STOP242', 'STEP14 gas drift'])
    )
    return {
        'status': 'PASS WITH DOCUMENTED DEVIATION' if bound else 'BLOCKED',
        'recordedOwnerScopeApprovalVerified': bound,
        'amendment': amendment['id'],
        'originalG1Discharged': False,
        'originalPhase3FullPass': False,
        'newExecutionAuthority': False,
        'scope': 'Exact previously accepted V2 preview/coexistence and disclosed procedure exceptions only',
        'limitation': 'Historical scope acceptance persists; expired execution authority is not renewed or usable by this report',
    }


def verify(index, root):
    if index.get('schemaVersion') != 1:
        raise EvidenceError('Unsupported evidence index')
    required = {'latest-status', 'provenance-gap', 'settled-status', 'procedure-gaps',
                'g7-manifest', 'g7-preview', 'g7-source-package'}
    if not required.issubset(index.get('files', {})):
        raise EvidenceError('Missing mandatory evidence index entries')
    records, bodies = {}, {}
    for name, item in index['files'].items():
        body = verified_bytes(root, item)
        bodies[name] = body
        if item['path'].endswith('.json'):
            records[name] = json.loads(body)
    manifest = records['g7-manifest']
    # Parse the exact snapshots whose complete file hashes were verified above.
    # Reopening paths here could observe different archive bytes during a write.
    assets = verify_preview(io.BytesIO(bodies['g7-preview']), manifest['assetFiles'])
    packaged = verify_source_package(io.BytesIO(bodies['g7-source-package']),
                                     bodies['g7-manifest'], manifest)
    return {
        'integrity': 'PASS',
        'filesVerified': len(index['files']),
        'packagedSourcesVerified': packaged['sources'],
        'packagedAssetsVerified': assets,
        'originalAcceptance': acceptance(records),
        'revisedScopeAcceptance': revised_acceptance(records, bodies),
        'limitations': [
            'Local hash/package integrity is not authenticated execution-source provenance.',
            'Retained hosted/browser results are historical evidence, not fresh hosted availability.',
            'The sprint build is separate from the exact archived G7 artifact.',
            'No receipts, events, approvals, gates or pre-broadcast controls are reconstructed.',
        ],
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--index', type=Path, default=Path(__file__).resolve().parents[1] / 'docs/PHASE3_EVIDENCE_INDEX.json')
    parser.add_argument('--evidence-root', type=Path, required=True)
    parser.add_argument('--output', type=Path)
    args = parser.parse_args()
    try:
        result = verify(json.loads(args.index.read_text()), args.evidence_root.resolve())
    except (EvidenceError, OSError, ValueError, KeyError, tarfile.TarError, zipfile.BadZipFile) as error:
        parser.exit(1, f'BLOCKED evidence verification: {error}\n')
    text = json.dumps(result, indent=2, ensure_ascii=False) + '\n'
    if args.output:
        with args.output.open('x') as output:
            output.write(text)
    else:
        print(text, end='')


if __name__ == '__main__':
    main()
