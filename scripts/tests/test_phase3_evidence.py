import importlib.util
import io
import json
from pathlib import Path
import tarfile
import tempfile
import unittest
from unittest.mock import patch
import zipfile

spec = importlib.util.spec_from_file_location('evidence', Path(__file__).resolve().parents[1] / 'verify_phase3_evidence.py')
evidence = importlib.util.module_from_spec(spec)
spec.loader.exec_module(evidence)


class Phase3EvidenceTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)

    def test_modified_or_missing_receipt_bytes_fail_instead_of_reusing_a_pass(self):
        path = self.root / 'receipt.json'
        original = b'{"status":"0x1"}\n'
        path.write_bytes(original)
        item = {'path': path.name, 'sha256': evidence.digest(original), 'bytes': len(original)}
        self.assertEqual(evidence.verified_bytes(self.root, item), original)
        path.write_bytes(b'{"status":"0x0"}\n')
        with self.assertRaises(evidence.EvidenceError):
            evidence.verified_bytes(self.root, item)
        path.unlink()
        with self.assertRaises(evidence.EvidenceError):
            evidence.verified_bytes(self.root, item)

    def test_index_cannot_read_outside_evidence_root(self):
        for path in ['../secret', '/etc/passwd', 'folder/../../secret', 'folder\\secret']:
            with self.subTest(path=path), self.assertRaises(evidence.EvidenceError):
                evidence.evidence_path(self.root, path)
        (self.root / 'link').symlink_to('/etc/passwd')
        with self.assertRaises(evidence.EvidenceError):
            evidence.evidence_path(self.root, 'link')

    def test_parity_and_owner_approval_cannot_substitute_for_independent_provenance(self):
        records = {'latest-status': {'G1': 'PASS', 'G7': 'PASS', 'ownerDecision': {'granted': True}},
                   'provenance-gap': {'dataParityPASSReused': True, 'independencePASS': False},
                   'settled-status': {'G2_G6': 'PASS_REUSED_ACCEPTED_SCOPE'},
                   'procedure-gaps': {'ownerDecisionNeeded': False, 'gaps': [{'step': 14}]}}
        result = evidence.acceptance(records)
        self.assertEqual((result['G1'], result['G7'], result['Phase3']), ('BLOCKED', 'BLOCKED', 'PARTIAL'))
        self.assertEqual(result['retainedProcedureGapCount'], 1)

    def test_truthy_approval_strings_and_unresolved_procedure_gaps_do_not_close_g7(self):
        records = {'latest-status': {'G1': 'PASS', 'G7': 'PASS', 'ownerDecision': {'granted': 'true'}},
                   'provenance-gap': {'independencePASS': True},
                   'settled-status': {'G2_G6': 'PASS_REUSED_ACCEPTED_SCOPE'},
                   'procedure-gaps': {'ownerDecisionNeeded': True}}
        self.assertEqual(evidence.acceptance(records)['G7'], 'BLOCKED')
        records['latest-status']['ownerDecision']['granted'] = True
        self.assertEqual(evidence.acceptance(records)['G7'], 'BLOCKED')

    def test_preview_rejects_extra_files_even_when_approved_assets_match(self):
        path = self.root / 'preview.zip'
        asset = b'approved'
        expected = {'index.html': {'sha256': evidence.digest(asset), 'bytes': len(asset)}}
        with zipfile.ZipFile(path, 'w') as archive:
            archive.writestr('index.html', asset)
        self.assertEqual(evidence.verify_preview(path, expected), 1)
        with zipfile.ZipFile(path, 'a') as archive:
            archive.writestr('_worker.js', 'unapproved worker')
        with self.assertRaises(evidence.EvidenceError):
            evidence.verify_preview(path, expected)

    def test_source_archive_requires_its_exact_manifest_and_rejects_links(self):
        path = self.root / 'source.tar.gz'
        body = b'{}\n'
        manifest = {'sourceFiles': {}, 'assetFiles': {}}
        with tarfile.open(path, 'w:gz') as archive:
            item = tarfile.TarInfo('RELEASE-MANIFEST.json')
            item.size = len(body)
            archive.addfile(item, io.BytesIO(body))
        self.assertEqual(evidence.verify_source_package(path, body, manifest), {'sources': 0, 'assets': 0})
        with self.assertRaises(evidence.EvidenceError):
            evidence.verify_source_package(path, b'{ }\n', manifest)
        with tarfile.open(path, 'w:gz') as archive:
            item = tarfile.TarInfo('RELEASE-MANIFEST.json')
            item.type = tarfile.SYMTYPE
            item.linkname = '/etc/passwd'
            archive.addfile(item)
        with self.assertRaises(evidence.EvidenceError):
            evidence.verify_source_package(path, body, manifest)

    def test_absent_required_evidence_does_not_produce_a_partial_integrity_pass(self):
        with self.assertRaises(evidence.EvidenceError):
            evidence.verify({'schemaVersion': 1, 'files': {}}, self.root)

    def test_later_scope_approval_does_not_become_original_acceptance_or_new_authority(self):
        manifest, preview = b'approved manifest', b'approved ZIP'
        package = b'fixed reviewed package'
        amendment = {'id': 'P3-OPTION-B-20261027-v1', 'approvalGranted': False,
                     'preview': {'manifestSHA256': evidence.digest(manifest), 'zipSHA256': evidence.digest(preview)}}
        raw = json.dumps(amendment).encode()
        source = ('PHÊ DUYỆT ' + amendment['id'] + ' ' + evidence.digest(raw)
                  + ' P4-fixture ' + evidence.digest(package)
                  + '\nTôi chấp nhận phạm vi nghiệm thu điều chỉnh; STOP242; STEP14 gas drift.').encode()
        approval = {'status': 'EXPLICIT_OWNER_APPROVAL_RECORDED',
                    'decisionId': 'P4-fixture',
                    'transitionAmendmentSHA256': evidence.digest(raw),
                    'approvalEvidenceSHA256': evidence.digest(source),
                    'decisionPackageSHA256': evidence.digest(package)}
        records = {'revised-amendment': amendment, 'revised-parent-approval': approval}
        bodies = {'revised-amendment': raw, 'revised-owner-source': source,
                  'revised-parent-approval': json.dumps(approval).encode(), 'revised-decision-package': package,
                  'g7-manifest': manifest, 'g7-preview': preview}
        result = evidence.revised_acceptance(records, bodies)
        self.assertEqual(result['status'], 'PASS WITH DOCUMENTED DEVIATION')
        self.assertFalse(result['originalG1Discharged'])
        self.assertFalse(result['originalPhase3FullPass'])
        self.assertFalse(result['newExecutionAuthority'])
        bodies['g7-preview'] = b'another build with passing tests'
        self.assertEqual(evidence.revised_acceptance(records, bodies)['status'], 'BLOCKED')
        bodies['g7-preview'] = preview
        bodies['revised-amendment'] += b' '
        self.assertEqual(evidence.revised_acceptance(records, bodies)['status'], 'BLOCKED')
        self.assertEqual(evidence.revised_acceptance({}, {})['status'], 'BLOCKED')

    def test_archives_are_read_from_the_same_verified_snapshot_not_reopened_paths(self):
        asset = b'approved bytes'
        manifest = {'sourceFiles': {}, 'assetFiles': {
            'index.html': {'sha256': evidence.digest(asset), 'bytes': len(asset)}}}
        manifest_bytes = json.dumps(manifest).encode()
        preview, sources = io.BytesIO(), io.BytesIO()
        with zipfile.ZipFile(preview, 'w') as archive:
            archive.writestr('index.html', asset)
        with tarfile.open(fileobj=sources, mode='w:gz') as archive:
            for name, body in [('RELEASE-MANIFEST.json', manifest_bytes), ('frontend/dist/index.html', asset)]:
                item = tarfile.TarInfo(name)
                item.size = len(body)
                archive.addfile(item, io.BytesIO(body))
        records = {'latest-status': {'G1': 'BLOCKED', 'G7': 'BLOCKED'},
                   'provenance-gap': {'independencePASS': False},
                   'settled-status': {'G2_G6': 'PASS_REUSED_ACCEPTED_SCOPE'},
                   'procedure-gaps': {'gaps': [], 'ownerDecisionNeeded': True},
                   'g7-manifest': manifest}
        bodies = {name + '.json': json.dumps(body).encode() for name, body in records.items()}
        bodies.update({'preview.zip': preview.getvalue(), 'source.tar.gz': sources.getvalue()})
        files = {name: {'path': name + '.json'} for name in records}
        files.update({'g7-preview': {'path': 'preview.zip'}, 'g7-source-package': {'path': 'source.tar.gz'}})
        # Simulate verified snapshots retained after files move/change/disappear.
        # No archive exists at these paths, so a second filesystem read must fail.
        with patch.object(evidence, 'verified_bytes', side_effect=lambda root, item: bodies[item['path']]):
            result = evidence.verify({'schemaVersion': 1, 'files': files}, self.root)
        self.assertEqual(result['integrity'], 'PASS')
        self.assertEqual(result['packagedAssetsVerified'], 1)
        self.assertEqual(result['originalAcceptance']['G1'], 'BLOCKED')


if __name__ == '__main__':
    unittest.main()
