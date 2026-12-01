//! Cache-only benchmark. Run with `cargo run --example bench_ai_checkpoint`.
use std::collections::HashMap;
use std::path::Path;
use std::time::Instant;

use opencull_lib::ai::store::{FaceRecord, Record, Store};
use opencull_lib::ai::Rules;

fn median(values: &mut [f64]) -> f64 {
    values.sort_by(f64::total_cmp);
    values[values.len() / 2]
}

fn main() {
    const PHOTOS: usize = 10_000;
    const SAVE_EVERY: usize = 150;
    const TRIALS: usize = 5;
    let folder = Path::new("/fixture");
    let face: FaceRecord = serde_json::from_value(serde_json::json!({
        "x": 0.21, "y": 0.14, "w": 0.14, "h": 0.18, "subject": true, "eyesShut": false,
        "lookingAway": false, "sharpness": 84.0, "eye": 0.31, "eyesRead": true, "state": "Eyes Open"
    }))
    .unwrap();
    let mut checkpoint_p95s = Vec::new();
    let mut reopen_times = Vec::new();
    let mut bytes_written = Vec::new();

    for trial in 0..TRIALS {
        let dir = std::env::temp_dir().join(format!("opencull-checkpoint-{}-{trial}", std::process::id()));
        std::fs::create_dir(&dir).unwrap();
        let store = Store::new(dir.clone());
        let epoch = store.checkpoint_epoch();
        let mut pending = HashMap::new();
        let mut checkpoints = Vec::new();
        let rules = Rules::Advanced;
        for index in 0..PHOTOS {
            let path = folder.join(format!("frame-{index:05}.jpg"));
            let record = Record {
                faces: vec![face.clone(); 1 + index % 3],
                score: Some(80.0),
                focus: Some(0.84),
                gaze: Some(0.93),
                ..Default::default()
            };
            pending.insert(path.to_string_lossy().into_owned(), ("v1".into(), record));
            if (index + 1) % SAVE_EVERY == 0 || index + 1 == PHOTOS {
                let start = Instant::now();
                assert!(store.checkpoint(folder, rules, epoch, &pending));
                checkpoints.push(start.elapsed().as_secs_f64() * 1_000.0);
                pending.clear();
            }
        }

        // All paths are unique, so no compaction rewrite occurs in this run.
        bytes_written.push(store.usage().0 as f64);
        let reopened = Store::new(dir.clone());
        let start = Instant::now();
        let loaded = reopened.load(folder, rules);
        reopen_times.push(start.elapsed().as_secs_f64() * 1_000.0);
        assert_eq!(loaded.len(), PHOTOS);
        checkpoints.sort_by(f64::total_cmp);
        checkpoint_p95s.push(checkpoints[(95 * checkpoints.len()).div_ceil(100) - 1]);
        std::fs::remove_dir_all(dir).unwrap();
    }

    println!("{PHOTOS} photos, {TRIALS} trials, checkpoint every {SAVE_EVERY} photos");
    println!("Checkpoint p95: {:.2} ms", median(&mut checkpoint_p95s));
    println!("Bytes written: {:.0}", median(&mut bytes_written));
    println!("Warm reopen: {:.2} ms", median(&mut reopen_times));
}
