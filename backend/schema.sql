CREATE TABLE `sr_daily` (
	`day` integer NOT NULL,
	`song` text NOT NULL,
	`origin` integer NOT NULL,
	`n` integer NOT NULL,
	`amount` integer NOT NULL,
	`done` integer NOT NULL,
	`fast` integer NOT NULL,
	`replay` integer NOT NULL,
	`ten` integer NOT NULL,
	`quarter` integer NOT NULL,
	`half` integer NOT NULL,
	`threeq` integer NOT NULL,
	`almost` integer NOT NULL,
	PRIMARY KEY(`day`, `song`, `origin`)
);
--> statement-breakpoint
CREATE TABLE `sr_plays` (
	`token` text PRIMARY KEY NOT NULL,
	`day` integer NOT NULL,
	`song` text NOT NULL,
	`revision` integer NOT NULL,
	`origin` integer NOT NULL,
	`heard` integer NOT NULL,
	`ten` integer NOT NULL,
	`done` integer NOT NULL,
	`fast` integer NOT NULL,
	`replay` integer NOT NULL,
	`status` integer NOT NULL,
	`pending` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `sr_play_day` ON `sr_plays` (`day`);