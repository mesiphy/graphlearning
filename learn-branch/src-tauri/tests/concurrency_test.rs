use learn_branch_lib::vault::VaultLockManager;
use std::sync::Arc;
use std::thread;
use std::time::Duration;
use tempfile::tempdir;

#[test]
fn test_concurrent_lock_acquisition() {
    let lock_manager = Arc::new(VaultLockManager::new());
    let dir = tempdir().unwrap();
    let file_path = dir.path().join("test-file.md");

    // Create the file
    std::fs::write(&file_path, "test content").unwrap();

    let path1 = file_path.clone();
    let path2 = file_path.clone();
    let manager1 = Arc::clone(&lock_manager);
    let manager2 = Arc::clone(&lock_manager);

    // Thread 1 acquires lock
    let handle1 = thread::spawn(move || {
        let result = manager1.acquire_lock(&path1, "thread-1");
        assert!(result.is_ok(), "Thread 1 should acquire lock");

        // Hold lock for a bit
        thread::sleep(Duration::from_millis(100));

        // Release lock
        manager1.release_lock(&path1, "thread-1").unwrap();
    });

    // Thread 2 tries to acquire lock (should fail initially)
    let handle2 = thread::spawn(move || {
        thread::sleep(Duration::from_millis(50)); // Let thread 1 acquire first

        let result = manager2.acquire_lock(&path2, "thread-2");
        assert!(
            result.is_err(),
            "Thread 2 should fail to acquire lock while thread 1 holds it"
        );

        // Wait for thread 1 to release
        thread::sleep(Duration::from_millis(100));

        // Now it should succeed
        let result2 = manager2.acquire_lock(&path2, "thread-2");
        assert!(
            result2.is_ok(),
            "Thread 2 should acquire lock after thread 1 releases"
        );

        manager2.release_lock(&path2, "thread-2").unwrap();
    });

    handle1.join().unwrap();
    handle2.join().unwrap();
}

#[test]
fn test_concurrent_writes_with_locks() {
    let lock_manager = Arc::new(VaultLockManager::new());
    let dir = tempdir().unwrap();
    let file_path = dir.path().join("concurrent-write.md");

    // Create initial file
    std::fs::write(&file_path, "initial").unwrap();

    let mut handles = vec![];

    for i in 0..5 {
        let path = file_path.clone();
        let manager = Arc::clone(&lock_manager);

        let handle = thread::spawn(move || {
            let owner = format!("writer-{}", i);

            // Try to acquire lock
            loop {
                match manager.acquire_lock(&path, &owner) {
                    Ok(_version) => break,
                    Err(_) => {
                        // Lock held by someone else, wait and retry
                        thread::sleep(Duration::from_millis(10));
                    }
                }
            }

            // Simulate write
            let content = format!("written by {}", owner);
            std::fs::write(&path, &content).unwrap();
            thread::sleep(Duration::from_millis(20));

            // Release lock
            manager.release_lock(&path, &owner).unwrap();

            content
        });

        handles.push(handle);
    }

    // Collect results
    let results: Vec<String> = handles.into_iter().map(|h| h.join().unwrap()).collect();

    // Verify all threads completed
    assert_eq!(results.len(), 5);

    // Verify file has one of the expected contents
    let final_content = std::fs::read_to_string(&file_path).unwrap();
    assert!(
        results.contains(&final_content),
        "Final content should match one of the writes"
    );
}

#[test]
fn test_lock_info_retrieval() {
    let lock_manager = VaultLockManager::new();
    let dir = tempdir().unwrap();
    let file_path = dir.path().join("lock-info-test.md");

    std::fs::write(&file_path, "test").unwrap();

    // No lock initially
    assert!(lock_manager.get_lock_info(&file_path).is_none());

    // Acquire lock
    lock_manager.acquire_lock(&file_path, "owner-1").unwrap();

    // Check lock info
    let info = lock_manager.get_lock_info(&file_path);
    assert!(info.is_some());
    let (owner, _time) = info.unwrap();
    assert_eq!(owner, "owner-1");

    // Release lock
    lock_manager.release_lock(&file_path, "owner-1").unwrap();

    // No lock after release
    assert!(lock_manager.get_lock_info(&file_path).is_none());
}

#[test]
fn test_version_conflict_detection() {
    let lock_manager = VaultLockManager::new();
    let dir = tempdir().unwrap();
    let file_path = dir.path().join("version-test.md");

    std::fs::write(&file_path, "version 1").unwrap();

    // Acquire lock and get version
    let version1 = lock_manager.acquire_lock(&file_path, "owner-1").unwrap();
    lock_manager.release_lock(&file_path, "owner-1").unwrap();

    // Modify file externally with sufficient delay
    thread::sleep(Duration::from_secs(2));
    std::fs::write(&file_path, "version 2").unwrap();

    // Try to check with old version
    let result = lock_manager.check_version(&file_path, version1);
    assert!(result.is_err(), "Should detect version conflict");
}

#[test]
fn test_multiple_files_concurrent_access() {
    let lock_manager = Arc::new(VaultLockManager::new());
    let dir = tempdir().unwrap();

    let mut handles = vec![];

    // Create and lock multiple files concurrently
    for i in 0..10 {
        let file_path = dir.path().join(format!("file-{}.md", i));
        std::fs::write(&file_path, format!("content {}", i)).unwrap();

        let manager = Arc::clone(&lock_manager);

        let handle = thread::spawn(move || {
            let owner = format!("owner-{}", i);

            // Acquire lock
            let result = manager.acquire_lock(&file_path, &owner);
            assert!(result.is_ok(), "Should acquire lock on separate file");

            // Hold briefly
            thread::sleep(Duration::from_millis(50));

            // Release
            manager.release_lock(&file_path, &owner).unwrap();
        });

        handles.push(handle);
    }

    // All threads should complete without blocking each other
    for handle in handles {
        handle.join().unwrap();
    }
}
