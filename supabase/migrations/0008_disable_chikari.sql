-- chikari.moe answers our cloud host with 403 (seen Dec 2026). To undo: set enabled = true.
update sites set enabled = false where id = 'chikari';
