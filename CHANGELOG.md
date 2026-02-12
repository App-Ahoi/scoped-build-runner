# Changelog

All notable changes to the "Scoped Build Runner" extension will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [0.1.0] - 2026-02-12

### Added
- Single-file `build_runner build` with `--build-filter` for fast, scoped code generation
- Single-file `build_runner watch` with `--build-filter` for iterative development
- Full-project `build_runner build` command
- Go to generated part file command (opt-in context menu item)
- Delete generated files command (opt-in context menu item)
- FVM support (opt-in via `scopedBuildRunner.useFvm` setting)
- Monorepo support — finds the nearest `pubspec.yaml` for each file
- Status bar indicator for active watch mode with click-to-stop
- Keyboard shortcuts: `Cmd+Alt+B` / `Ctrl+Alt+B` for build, `Cmd+Alt+W` / `Ctrl+Alt+W` for watch
- `--delete-conflicting-outputs` option (enabled by default)
- Explorer context menu integration for `.dart` files and folders
- Build terminal reuse — `run` and `runAll` commands reuse a single terminal instead of spawning new ones
