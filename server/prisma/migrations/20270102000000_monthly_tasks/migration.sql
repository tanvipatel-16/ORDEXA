-- Monthly planning list, separate from dated tasks. Additive only:
-- existing users/tasks/notes are untouched.
CREATE TABLE "MonthlyTask" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "category" TEXT NOT NULL DEFAULT 'Personal',
    "priority" TEXT NOT NULL DEFAULT 'Low',
    "month" TEXT NOT NULL,
    "week" INTEGER NOT NULL,
    "isDone" BOOLEAN NOT NULL DEFAULT false,
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "MonthlyTask_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "MonthlyTask_userId_month_week_idx" ON "MonthlyTask"("userId", "month", "week");
ALTER TABLE "MonthlyTask" ADD CONSTRAINT "MonthlyTask_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
