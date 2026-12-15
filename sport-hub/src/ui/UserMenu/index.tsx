"use client"

import { useSession, signIn, signOut } from "next-auth/react"
import Link from "next/link"
import { useState, useRef, useEffect } from "react"
import styles from "./styles.module.css"
import { Avatar, Button } from '@slacklineinternational/onsight/react';
import { ChevronIcon } from "@ui/Icons/ChevronIcon"
import { roleHasPermission } from "src/types/rbac"

export default function UserMenu() {
  const { data: session, status } = useSession()
  const [isOpen, setIsOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  // Close menu when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside)
      return () => document.removeEventListener("mousedown", handleClickOutside)
    }
  }, [isOpen])

  if (status === "loading") {
    return (
      <div className={styles.userMenuLoading}>
        <div className={styles.userMenuLoadingAvatar} />
      </div>
    )
  }

  if (!session) {
    return (
      <Button
        onClick={() => signIn("cognito")}
        variant="primary"
      >
        Sign In
      </Button>
    )
  }

  return (
    <div className={styles.userMenuRelative} ref={menuRef}>
      <Button
        onClick={() => setIsOpen(!isOpen)}
        className={styles.userMenuButton}
        aria-expanded={isOpen}
        aria-haspopup="true"
        variant="ghost"
      >
        <Avatar
          className={styles.userAvatar}
          decorative
          name={session.user.name || session.user.email || "User"}
          size="small"
          src={session.user.image || undefined}
        />
        <div className={styles.userMenuText}>
          <div className={styles.userMenuName}>
            {session.user.name || "User"}
          </div>
          <div className={styles.userMenuEmail}>
            {session.user.email}
          </div>
        </div>
        <ChevronIcon direction={isOpen ? "up" : "down"} />
      </Button>

      {isOpen && (
        <div className={styles.userMenuDropdown}>
          <div className={styles.userMenuDropdownHeader}>
            <div className={styles.userMenuDropdownName}>{session.user.name}</div>
            <div className={styles.userMenuDropdownEmail}>{session.user.email}</div>
          </div>

          <a
            href="/dashboard"
            className={styles.userMenuDropdownLink}
            onClick={() => setIsOpen(false)}
          >
            Dashboard
          </a>

          <Link
            href="/world_records/my-claims"
            className={styles.userMenuDropdownLink}
            onClick={() => setIsOpen(false)}
          >
            My Claims
          </Link>

          {roleHasPermission(session.user.roles, 'admin:access') && (
            <a
              href="/admin"
              className={styles.userMenuDropdownLink}
              onClick={() => setIsOpen(false)}
            >
              Admin Panel
            </a>
          )}

          {(roleHasPermission(session.user.roles, 'events:create') || session.user.userSubTypes?.includes('organizer')) && (
            <Link
              href="/events/my-events"
              className={styles.userMenuDropdownLink}
              onClick={() => setIsOpen(false)}
            >
              My Events
            </Link>
          )}

          <button
            onClick={() => {
              setIsOpen(false)
              signOut({ callbackUrl: "/" })
            }}
            className={styles.userMenuDropdownSignOut}
          >
            Sign Out
          </button>
        </div>
      )}
    </div>
  )
}
