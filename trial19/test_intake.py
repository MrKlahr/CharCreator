import hashlib
from pathlib import Path
import tempfile
import unittest
from zipfile import ZipFile
from intake import digest, ingest

class Intake(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.png = b"\x89PNG\r\n\x1a\n" + b"fixture"
        self.orig = {"key":"01", "name":"Test", "sha256":hashlib.sha256(self.png).hexdigest()}

    def write(self, name, image, duplicate=False):
        file = self.root / name
        file.parent.mkdir(exist_ok=True)
        with ZipFile(file, "w") as archive:
            archive.writestr("nested/neutral.png", image)
            archive.writestr("../../other.txt", "never extract")
            if duplicate:
                archive.writestr("neutral.png", image)
        return file

    def test_selects_digest_and_refuses_overwrite(self):
        self.write("Test.zip",self.png+b"other")
        self.write("different.zip",self.png)
        out = self.root/"out"
        args = ("original", self.root, out, {"original":[self.orig]}, {})
        self.assertEqual(ingest(*args)["matched"],1)
        self.assertEqual((out/"inputs/01.png").read_bytes(), self.png)
        self.assertFalse((out/"other.txt").exists())
        with self.assertRaises(FileExistsError):
            ingest(*args)

    def test_ambiguous_neutral(self):
        self.write("test.zip",self.png,True)
        out=self.root/"out"
        result=ingest("original",self.root,out,{"original":[self.orig]}, {})
        self.assertEqual(result["missing"],["01"])
        self.assertEqual(len(result["rejected"]),1)
        self.assertFalse((out/"sample.json").exists())

    def test_fresh_must_match_archive_and_not_repeat_original(self):
        path=self.write("NPCs/Test.zip",self.png)
        roster={"original":[self.orig],"fresh":[dict(self.orig,group="NPCs",file=path.name,bytes=path.stat().st_size)]}
        def run(folder,sha):
            return ingest("fresh",self.root,self.root/folder,roster,{"01":sha})
        self.assertEqual(run("bad","0"*64)["matched"],0)
        self.assertEqual(run("duplicate",digest(path))["matched"],0)
        roster["original"]=[]
        self.assertEqual(run("valid",digest(path))["matched"],1)

if __name__ == "__main__":
    unittest.main()
