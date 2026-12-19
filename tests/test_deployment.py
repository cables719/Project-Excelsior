"""Offline regression tests for public deployment entry points."""
import contextlib
import io
import json
from pathlib import Path
import runpy
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
HELPER = ROOT / 'scripts' / 'deploy-candidate.py'
SERVICE = 'sample-service'
REVISION = SERVICE + '-00001-abc'
TARGET = ['--project', 'sample-project', '--region', 'us-central1']
IMAGE = 'us-central1-docker.pkg.dev/sample-project/repo/app@sha256:' + ('a' * 64)
TRAFFIC = [{'revisionName': REVISION, 'percent': 100}, {'tag': 'prior', 'revisionName': 'prior'}]


class Launchers(unittest.TestCase):
    def test_retired_launchers_cannot_read_settings_or_deploy(self):
        bat = [s.strip().lower() for s in (ROOT / 'deploy-custom.bat').read_text().splitlines() if s.strip()]
        self.assertEqual(bat[0], '@echo off')
        self.assertEqual(bat[-1], 'exit /b 2')
        for line in bat[1:-1]:
            self.assertRegex(line, r'^echo [a-z0-9 ._-]+ 1>&2$')
        ps = [s for s in (ROOT / 'scripts' / 'deploy-env.ps1').read_text().splitlines()
              if s and not s.startswith('#')]
        self.assertEqual(len(ps), 1)
        self.assertTrue(ps[0].startswith('throw '))

    def test_supported_launcher_calls_helper(self):
        bat = (ROOT / 'deploy.bat').read_text()
        self.assertIn(r'python "%~dp0scripts\deploy-candidate.py" %*', bat)
        self.assertNotIn('gcloud', bat.lower())

    def invoke(self, artifact, traffic=TRAFFIC, reject=False):
        argv = [str(HELPER), *TARGET, '--service', SERVICE, '--expected-live-revision', REVISION, *artifact]
        response = subprocess.CompletedProcess([], 0, json.dumps({'status': {'traffic': traffic}}))
        with patch.object(sys, 'argv', argv), patch('shutil.which', return_value='gcloud'), \
                patch('subprocess.run', return_value=response) as cli, \
                contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(io.StringIO()):
            if reject:
                with self.assertRaises(SystemExit) as e:
                    runpy.run_path(str(HELPER), run_name='__main__')
                self.assertNotEqual(e.exception.code, 0)
            else:
                runpy.run_path(str(HELPER), run_name='__main__')
        calls = [c.args[0] for c in cli.call_args_list]
        for c in calls:
            self.assertEqual(c[0:2], ['gcloud', 'run'])
            if c[2] != 'deploy':
                self.assertEqual(c[2:5], ['services', 'describe', SERVICE])
        deployments = [c for c in calls if c[2] == 'deploy']
        expected = ['gcloud', 'run', 'deploy', SERVICE, *TARGET, *artifact, '--no-traffic', '--tag', 'candidate']
        self.assertEqual(deployments, [] if reject else [expected])

    def test_only_pinned_image_stages_without_replacing_configuration(self):
        self.invoke(['--image', IMAGE])
        self.invoke(['--image', IMAGE.split('@')[0] + ':latest'], reject=True)
        self.invoke(['--image', IMAGE.replace('sample-project', 'different-project')], reject=True)

    def test_changed_absent_or_split_traffic_stops_before_staging(self):
        for traffic in [[], [{'revisionName': 'changed', 'percent': 100}],
                        [{'revisionName': REVISION, 'percent': 95}, {'revisionName': 'other', 'percent': 5}]]:
            with self.subTest(traffic=traffic):
                self.invoke(['--image', IMAGE], traffic, reject=True)

    def test_reviewed_source_and_incomplete_checkout(self):
        with tempfile.TemporaryDirectory() as tmp:
            source = Path(tmp).resolve()
            self.invoke(['--source', str(source)], reject=True)
            for f in ('package.json', 'Dockerfile', 'src/lib/ai-budget.ts', 'src/lib/request-user.ts'):
                (source / f).parent.mkdir(parents=True, exist_ok=True)
                (source / f).touch()
            self.invoke(['--source', str(source)])
