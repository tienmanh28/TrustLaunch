import hashlib
import importlib.util
import json
from pathlib import Path
import tempfile
import unittest

spec = importlib.util.spec_from_file_location('vendor_pins', Path(__file__).resolve().parents[1] / 'verify_vendor_pins.py')
pins = importlib.util.module_from_spec(spec)
spec.loader.exec_module(pins)

COMMIT = 'cab19933c33c2ad1d4c7a84864a3601dddfd16f3'


def sha(data):
    return hashlib.sha256(data).hexdigest()


class VendorPinTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.files = {
            'LICENSE': b'MIT\n',
            'contracts/token/A.sol': b'pragma solidity ^0.8.20;\nimport {B} from "../utils/B.sol";\ncontract A {}\n',
            'contracts/utils/B.sol': b'pragma solidity ^0.8.20;\nimport {\n    C\n} from "./C.sol";\nlibrary B {}\n',
            'contracts/utils/C.sol': b'pragma solidity ^0.8.20;\n// import "./Missing.sol"; is only a comment\nlibrary C {}\n',
        }
        for name, data in self.files.items():
            path = self.root / name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(data)
        self.manifest = {
            'library': 'OpenZeppelin Contracts', 'release': 'v5.7.0', 'commit': COMMIT,
            'repository': 'https://github.com/OpenZeppelin/openzeppelin-contracts',
            'sourceArchiveSHA256': '0' * 64, 'scope': 'fixture',
            'filesSHA256': {name: sha(data) for name, data in sorted(self.files.items())},
        }
        self.write_manifest()

    def write_manifest(self):
        (self.root / 'SOURCE.json').write_text(json.dumps(self.manifest, indent=2) + '\n')

    def assert_fails(self, fragment):
        with self.assertRaises(pins.VendorPinError) as caught:
            pins.verify(self.root)
        self.assertIn(fragment, str(caught.exception))

    def test_consistent_fixture_passes_including_multiline_import(self):
        result = pins.verify(self.root)
        self.assertEqual(result['status'], 'PASS')
        self.assertEqual(result['filesVerified'], 4)

    def test_one_changed_byte_in_any_file_fails(self):
        path = self.root / 'contracts/utils/C.sol'
        path.write_bytes(path.read_bytes().replace(b'library C', b'library D'))
        self.assert_fails('hash mismatch: contracts/utils/C.sol')

    def test_missing_listed_file_fails(self):
        (self.root / 'contracts/utils/C.sol').unlink()
        self.assert_fails('missing file: contracts/utils/C.sol')

    def test_unlisted_extra_file_fails(self):
        (self.root / 'contracts/utils/Extra.sol').write_bytes(b'library Extra {}\n')
        self.assert_fails('unlisted file in vendor root: contracts/utils/Extra.sol')

    def test_unsafe_manifest_paths_fail(self):
        for name in ['../outside.sol', '/etc/passwd', 'contracts\\x.sol', 'contracts/./x.sol', 'SOURCE.json']:
            with self.subTest(name=name):
                files = dict(self.manifest['filesSHA256'])
                files[name] = '0' * 64
                self.manifest['filesSHA256'] = dict(sorted(files.items()))
                self.write_manifest()
                self.assert_fails('unsafe path in manifest')
                self.setUp()

    def test_symlinked_file_fails_even_with_matching_content(self):
        target = self.root.parent / f'{self.root.name}-outside.sol'
        target.write_bytes(self.files['contracts/utils/C.sol'])
        self.addCleanup(target.unlink)
        (self.root / 'contracts/utils/C.sol').unlink()
        (self.root / 'contracts/utils/C.sol').symlink_to(target)
        self.assert_fails('symlink not allowed: contracts/utils/C.sol')

    def test_unresolved_import_fails(self):
        data = b'pragma solidity ^0.8.20;\nimport "./Missing.sol";\nlibrary C {}\n'
        (self.root / 'contracts/utils/C.sol').write_bytes(data)
        self.manifest['filesSHA256']['contracts/utils/C.sol'] = sha(data)
        self.write_manifest()
        self.assert_fails('unresolved import in contracts/utils/C.sol: ./Missing.sol')

    def test_non_relative_import_fails(self):
        data = b'pragma solidity ^0.8.20;\nimport {X} from "@openzeppelin/contracts/X.sol";\nlibrary C {}\n'
        (self.root / 'contracts/utils/C.sol').write_bytes(data)
        self.manifest['filesSHA256']['contracts/utils/C.sol'] = sha(data)
        self.write_manifest()
        self.assert_fails('non-relative import in contracts/utils/C.sol')

    def test_malformed_metadata_fails(self):
        self.manifest['filesSHA256']['contracts/utils/C.sol'] = 'ABC'
        self.manifest['commit'] = 'v5.7.0'
        self.write_manifest()
        self.assert_fails('malformed hash for contracts/utils/C.sol')
        self.assert_fails('commit is not a 40-character lowercase hex SHA')
        del self.manifest['filesSHA256']
        self.write_manifest()
        self.assert_fails('missing keys: filesSHA256')

    def test_unsorted_listing_fails(self):
        self.manifest['filesSHA256'] = dict(reversed(list(self.manifest['filesSHA256'].items())))
        self.write_manifest()
        self.assert_fails('filesSHA256 keys are not sorted')

    def test_import_parser_handles_solidity_forms(self):
        source = (
            'import "./A.sol";\nimport {B, C} from "../B.sol";\nimport * as D from "./D.sol";\n'
            'import E from "./E.sol";\nimport {\n  F,\n  G\n} from "./F.sol";\n  // import "./NotThis.sol";\n'
        )
        self.assertEqual(pins.solidity_imports(source), ['./A.sol', '../B.sol', './D.sol', './E.sol', './F.sol'])

    def test_repository_vendor_set_passes(self):
        openzeppelin, chainlink = (pins.verify(root) for root in pins.DEFAULT_ROOTS)
        self.assertEqual(openzeppelin['commit'], COMMIT)
        self.assertGreaterEqual(openzeppelin['filesVerified'], 60)
        self.assertEqual(chainlink['commit'], '86aa5a1d34b20eda8d18fe6eb0e4882948e545ba')
        self.assertEqual(chainlink['filesVerified'], 5)


if __name__ == '__main__':
    unittest.main()
