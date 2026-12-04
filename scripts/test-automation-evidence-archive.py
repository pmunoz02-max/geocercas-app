from pathlib import Path
import importlib.util, tempfile, json, zipfile, unittest

spec=importlib.util.spec_from_file_location('archive',Path(__file__).with_name('automation-evidence-archive.py'))
archive=importlib.util.module_from_spec(spec);spec.loader.exec_module(archive)

class ArchiveTests(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory();self.addCleanup(self.tmp.cleanup)
        self.root=Path(self.tmp.name);self.data=b'{"test":true}\n'
        (self.root/'evidence.json').write_bytes(self.data)
        self.spec={'project':archive.PROJECT,'environment':'preview','scope':'Synthetic test',
          'snapshot_at':'2026-12-04T00:00:00Z',
          'files':[{'name':'evidence.json','source':'evidence.json','sha256':archive.digest(self.data)}]}
    def pack(self,name='archive.zip'):
        p=self.root/'spec.json';p.write_text(json.dumps(self.spec))
        output=self.root/name
        return output,archive.pack(p,output)
    def rewrite(self,change):
        path,_=self.pack()
        with zipfile.ZipFile(path) as z:files={i.filename:z.read(i.filename) for i in z.infolist()}
        change(files)
        other=self.root/'changed.zip'
        with zipfile.ZipFile(other,'w') as z:
            for n,d in files.items():z.writestr(n,d)
        return other,archive.digest(other.read_bytes())
    def test_roundtrip_and_source_preserved(self):
        p,r=self.pack();self.assertTrue(archive.verify(p,r['sha256'])['verified'])
        self.assertEqual((self.root/'evidence.json').read_bytes(),self.data)
    def test_deterministic(self):
        _,a=self.pack('a.zip');_,b=self.pack('b.zip');self.assertEqual(a,b)
    def test_no_overwrite(self):
        self.pack()
        with self.assertRaises(FileExistsError):self.pack()
    def test_source_tamper(self):
        (self.root/'evidence.json').write_text('changed')
        with self.assertRaises(ValueError):self.pack()
    def test_wrong_anchor(self):
        p,_=self.pack()
        with self.assertRaisesRegex(ValueError,'archive_hash'):archive.verify(p,'0'*64)
    def test_entry_tamper_even_with_new_zip_hash(self):
        p,h=self.rewrite(lambda f:f.update({'evidence.json':b'changed'}))
        with self.assertRaisesRegex(ValueError,'entry_hash'):archive.verify(p,h)
    def test_missing_entry(self):
        p,h=self.rewrite(lambda f:f.pop('evidence.json'))
        with self.assertRaisesRegex(ValueError,'manifest_members'):archive.verify(p,h)
    def test_extra_entry(self):
        p,h=self.rewrite(lambda f:f.update({'extra.txt':b'extra'}))
        with self.assertRaisesRegex(ValueError,'manifest_members'):archive.verify(p,h)
    def test_traversal(self):
        for name in ['../bad','/absolute','C:/bad','folder\\bad','a/./b','a//b']:
            with self.subTest(name=name),self.assertRaises(ValueError):archive.safe_name(name)
    def test_duplicate_name(self):
        self.spec['files'].append(dict(self.spec['files'][0]))
        with self.assertRaisesRegex(ValueError,'duplicate_name'):self.pack()
    def test_production_rejected(self):
        self.spec['environment']='production'
        with self.assertRaisesRegex(ValueError,'preview_scope'):self.pack()
    def test_file_size_bound(self):
        old=archive.MAX_FILE;archive.MAX_FILE=1
        try:
            with self.assertRaisesRegex(ValueError,'file_size'):self.pack()
        finally:archive.MAX_FILE=old

if __name__=='__main__':unittest.main()
