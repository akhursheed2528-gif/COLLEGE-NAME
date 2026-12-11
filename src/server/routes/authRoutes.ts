import { Router } from 'express';
import { desc, eq, or } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import { activityLogs, classes, collegeSettings, students, teachers, users } from '../../db/schema.ts';
import {
  hashPassword,
  logActivity,
  requireAuth,
  requireRole,
  signSessionToken,
  verifyPassword,
  type AuthRequest,
  type UserRole,
} from '../auth.ts';
import { ensureCollegeSeeded } from '../seed.ts';

const router = Router();

router.get('/bootstrap-status', async (_req, res) => {
  try {
    await ensureCollegeSeeded();
    const settingsRows = await db.select().from(collegeSettings).limit(1);
    const settings = settingsRows[0];
    const adminUsers = await db
      .select({ id: users.id, passwordHash: users.passwordHash })
      .from(users)
      .where(eq(users.role, 'admin'));

    const hasAdminPassword = adminUsers.some((u) => Boolean(u.passwordHash));
    const hasEnvPasscode = Boolean(process.env['ADMIN_PASSCODE']?.trim());

    res.json({
      collegeName: settings?.collegeName ?? 'DAR UL ILM College',
      collegeTagline: settings?.collegeTagline ?? 'Knowledge Is Light · علم نور ہے',
      logoUrl: settings?.logoUrl ?? '/src/assets/images/dar_ul_ilm_crest_1796972453267.jpg',
      sessionYear: settings?.sessionYear ?? '2026-2027',
      needsAdminPasswordClaim: !hasAdminPassword && !hasEnvPasscode,
      hasEnvPasscode,
    });
  } catch (error) {
    console.error('Bootstrap status error:', error);
    res.status(500).json({ error: 'Unable to load college portal status.' });
  }
});

router.post('/claim-admin', async (req, res) => {
  try {
    await ensureCollegeSeeded();
    const hasEnvPasscode = Boolean(process.env['ADMIN_PASSCODE']?.trim());
    if (hasEnvPasscode) {
      res.status(403).json({ error: 'Admin passcode is managed via environment configuration.' });
      return;
    }

    const { fullName, email, password } = req.body ?? {};
    if (typeof fullName !== 'string' || typeof email !== 'string' || typeof password !== 'string') {
      res.status(400).json({ error: 'Full name, email, and password are required.' });
      return;
    }
    if (password.length < 6) {
      res.status(400).json({ error: 'Password must be at least 6 characters.' });
      return;
    }

    const adminUsers = await db
      .select({ id: users.id, passwordHash: users.passwordHash })
      .from(users)
      .where(eq(users.role, 'admin'));
    if (adminUsers.some((u) => Boolean(u.passwordHash))) {
      res.status(409).json({ error: 'Initial admin credentials have already been claimed.' });
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();
    const passwordHash = hashPassword(password);

    const existing = await db.select().from(users).where(eq(users.email, normalizedEmail)).limit(1);
    let userRow;
    if (existing.length > 0) {
      const updated = await db
        .update(users)
        .set({
          fullName: fullName.trim(),
          role: 'admin',
          passwordHash,
          isActive: true,
          lastLoginAt: new Date(),
        })
        .where(eq(users.id, existing[0].id))
        .returning();
      userRow = updated[0];
    } else {
      const username = normalizedEmail.split('@')[0].replace(/[^a-z0-9._-]/g, '') || 'principal';
      const inserted = await db
        .insert(users)
        .values({
          email: normalizedEmail,
          username,
          fullName: fullName.trim(),
          role: 'admin',
          passwordHash,
          isActive: true,
          lastLoginAt: new Date(),
        })
        .returning();
      userRow = inserted[0];
    }

    const token = signSessionToken(userRow.id, 'admin');
    await logActivity({
      userId: userRow.id,
      actorName: userRow.fullName,
      actorRole: 'admin',
      action: 'ADMIN_CLAIM',
      module: 'Security',
      details: `Initial admin account claimed for ${userRow.email}`,
    });

    res.json({
      token,
      user: {
        id: userRow.id,
        email: userRow.email,
        username: userRow.username,
        fullName: userRow.fullName,
        role: userRow.role,
        linkedEntityId: userRow.linkedEntityId,
      },
    });
  } catch (error) {
    console.error('Claim admin error:', error);
    res.status(500).json({ error: 'Failed to claim initial admin account.' });
  }
});

router.post('/login', async (req, res) => {
  try {
    await ensureCollegeSeeded();
    const { portalRole, identifier, password } = req.body ?? {};
    if (
      (portalRole !== 'admin' && portalRole !== 'teacher' && portalRole !== 'student') ||
      typeof identifier !== 'string' ||
      typeof password !== 'string'
    ) {
      res.status(400).json({ error: 'Portal role, identifier, and password are required.' });
      return;
    }

    const cleanId = identifier.trim().toLowerCase();
    const envPasscode = process.env['ADMIN_PASSCODE']?.trim();

    if (portalRole === 'admin' && envPasscode && password === envPasscode) {
      let adminRows = await db.select().from(users).where(eq(users.role, 'admin')).limit(1);
      if (!adminRows.length) {
        adminRows = await db
          .insert(users)
          .values({
            email: cleanId.includes('@') ? cleanId : 'admin@darulilm.edu.pk',
            username: 'admin',
            fullName: 'College Administrator',
            role: 'admin',
            isActive: true,
            lastLoginAt: new Date(),
          })
          .returning();
      }
      const adminUser = adminRows[0];
      const token = signSessionToken(adminUser.id, 'admin');
      await logActivity({
        userId: adminUser.id,
        actorName: adminUser.fullName,
        actorRole: 'admin',
        action: 'LOGIN',
        module: 'Security',
        details: 'Admin signed in using environment passcode',
      });
      res.json({
        token,
        user: {
          id: adminUser.id,
          email: adminUser.email,
          username: adminUser.username,
          fullName: adminUser.fullName,
          role: 'admin',
          linkedEntityId: adminUser.linkedEntityId,
        },
      });
      return;
    }

    const found = await db
      .select()
      .from(users)
      .where(or(eq(users.email, cleanId), eq(users.username, cleanId)))
      .limit(1);

    const userRow = found[0];
    if (!userRow || userRow.role !== portalRole) {
      res.status(401).json({ error: 'Invalid credentials for the selected portal.' });
      return;
    }
    if (!userRow.isActive) {
      res.status(403).json({ error: 'This account is inactive. Please contact Admin.' });
      return;
    }
    if (!userRow.passwordHash) {
      res.status(401).json({
        error: 'Password not yet activated. Use "Activate / Reset Password" with your CNIC/B-Form or sign in with Google.',
      });
      return;
    }
    if (!verifyPassword(password, userRow.passwordHash)) {
      res.status(401).json({ error: 'Incorrect password. Please try again.' });
      return;
    }

    await db.update(users).set({ lastLoginAt: new Date() }).where(eq(users.id, userRow.id));
    const token = signSessionToken(userRow.id, userRow.role as UserRole);

    await logActivity({
      userId: userRow.id,
      actorName: userRow.fullName,
      actorRole: userRow.role,
      action: 'LOGIN',
      module: 'Security',
      details: `${userRow.role.toUpperCase()} portal sign-in (${userRow.username})`,
    });

    res.json({
      token,
      user: {
        id: userRow.id,
        email: userRow.email,
        username: userRow.username,
        fullName: userRow.fullName,
        role: userRow.role,
        linkedEntityId: userRow.linkedEntityId,
      },
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Login failed. Please try again.' });
  }
});

router.post('/reset-password-verify', async (req, res) => {
  try {
    await ensureCollegeSeeded();
    const { portalRole, identifier, cnicOrBform, newPassword } = req.body ?? {};
    if (
      (portalRole !== 'teacher' && portalRole !== 'student') ||
      typeof identifier !== 'string' ||
      typeof cnicOrBform !== 'string' ||
      typeof newPassword !== 'string'
    ) {
      res.status(400).json({ error: 'Role, ID/Email, CNIC/B-Form, and new password are required.' });
      return;
    }
    if (newPassword.length < 6) {
      res.status(400).json({ error: 'New password must be at least 6 characters.' });
      return;
    }

    const cleanId = identifier.trim().toLowerCase();
    const cleanDoc = cnicOrBform.replace(/[^0-9]/g, '');
    if (cleanDoc.length < 7) {
      res.status(400).json({ error: 'Enter a valid CNIC or B-Form number for verification.' });
      return;
    }

    const foundUsers = await db
      .select()
      .from(users)
      .where(or(eq(users.email, cleanId), eq(users.username, cleanId)))
      .limit(1);
    const userRow = foundUsers[0];

    if (!userRow || userRow.role !== portalRole || !userRow.linkedEntityId) {
      res.status(404).json({ error: 'No matching account found for that identifier.' });
      return;
    }

    let verified = false;
    if (portalRole === 'student') {
      const st = await db.select().from(students).where(eq(students.id, userRow.linkedEntityId)).limit(1);
      if (st[0]) {
        const bform = st[0].bFormCnic.replace(/[^0-9]/g, '');
        const gCnic = st[0].guardianCnic.replace(/[^0-9]/g, '');
        verified = cleanDoc === bform || cleanDoc === gCnic;
      }
    } else if (portalRole === 'teacher') {
      const tr = await db.select().from(teachers).where(eq(teachers.id, userRow.linkedEntityId)).limit(1);
      if (tr[0]) {
        const cnic = tr[0].cnic.replace(/[^0-9]/g, '');
        verified = cleanDoc === cnic;
      }
    }

    if (!verified) {
      res.status(403).json({ error: 'CNIC / B-Form verification did not match college records.' });
      return;
    }

    const passwordHash = hashPassword(newPassword);
    await db.update(users).set({ passwordHash }).where(eq(users.id, userRow.id));

    await logActivity({
      userId: userRow.id,
      actorName: userRow.fullName,
      actorRole: userRow.role,
      action: 'PASSWORD_RESET',
      module: 'Security',
      details: `Self-service password set/reset verified via CNIC/B-Form (${userRow.username})`,
    });

    res.json({ message: 'Password updated successfully. You can now sign in.' });
  } catch (error) {
    console.error('Reset password verify error:', error);
    res.status(500).json({ error: 'Failed to reset password.' });
  }
});

router.get('/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureCollegeSeeded();
    const user = req.authUser!;
    const settingsRows = await db.select().from(collegeSettings).limit(1);

    let profile: Record<string, unknown> | null = null;
    if (user.role === 'teacher' && user.linkedEntityId) {
      const tRows = await db.select().from(teachers).where(eq(teachers.id, user.linkedEntityId)).limit(1);
      if (tRows[0]) profile = tRows[0];
    } else if (user.role === 'student' && user.linkedEntityId) {
      const sRows = await db.select().from(students).where(eq(students.id, user.linkedEntityId)).limit(1);
      if (sRows[0]) {
        const clsRows = await db.select().from(classes).where(eq(classes.id, sRows[0].classId)).limit(1);
        profile = { ...sRows[0], classInfo: clsRows[0] ?? null };
      }
    }

    res.json({
      user,
      profile,
      settings: settingsRows[0] ?? null,
    });
  } catch (error) {
    console.error('Auth me error:', error);
    res.status(500).json({ error: 'Failed to fetch user session.' });
  }
});

router.post('/change-password', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { currentPassword, newPassword } = req.body ?? {};
    if (typeof newPassword !== 'string' || newPassword.length < 6) {
      res.status(400).json({ error: 'New password must be at least 6 characters.' });
      return;
    }

    const userRows = await db.select().from(users).where(eq(users.id, req.authUser!.id)).limit(1);
    const userRow = userRows[0];
    if (!userRow) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }

    if (userRow.passwordHash && (typeof currentPassword !== 'string' || !verifyPassword(currentPassword, userRow.passwordHash))) {
      res.status(400).json({ error: 'Current password is incorrect.' });
      return;
    }

    await db
      .update(users)
      .set({ passwordHash: hashPassword(newPassword) })
      .where(eq(users.id, userRow.id));

    await logActivity({
      userId: userRow.id,
      actorName: userRow.fullName,
      actorRole: userRow.role,
      action: 'PASSWORD_CHANGE',
      module: 'Security',
      details: 'User changed account password',
    });

    res.json({ message: 'Password updated successfully.' });
  } catch (error) {
    console.error('Change password error:', error);
    res.status(500).json({ error: 'Failed to update password.' });
  }
});

router.get('/security/users', requireAuth, requireRole('admin'), async (_req, res) => {
  try {
    const rows = await db
      .select({
        id: users.id,
        email: users.email,
        username: users.username,
        fullName: users.fullName,
        role: users.role,
        linkedEntityId: users.linkedEntityId,
        isActive: users.isActive,
        lastLoginAt: users.lastLoginAt,
        createdAt: users.createdAt,
        passwordHash: users.passwordHash,
      })
      .from(users)
      .orderBy(desc(users.id));

    res.json({
      users: rows.map((u) => ({
        id: u.id,
        email: u.email,
        username: u.username,
        fullName: u.fullName,
        role: u.role,
        linkedEntityId: u.linkedEntityId,
        isActive: u.isActive,
        hasPassword: Boolean(u.passwordHash),
        lastLoginAt: u.lastLoginAt,
        createdAt: u.createdAt,
      })),
    });
  } catch (error) {
    console.error('Security users error:', error);
    res.status(500).json({ error: 'Failed to load user accounts.' });
  }
});

router.post('/security/reset-user-password', requireAuth, requireRole('admin'), async (req: AuthRequest, res) => {
  try {
    const { userId, newPassword } = req.body ?? {};
    if (typeof userId !== 'number' || typeof newPassword !== 'string' || newPassword.length < 6) {
      res.status(400).json({ error: 'Valid userId and password (min 6 chars) required.' });
      return;
    }

    const updated = await db
      .update(users)
      .set({ passwordHash: hashPassword(newPassword) })
      .where(eq(users.id, userId))
      .returning();

    if (!updated.length) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }

    await logActivity({
      userId: req.authUser!.id,
      actorName: req.authUser!.fullName,
      actorRole: req.authUser!.role,
      action: 'ADMIN_PASSWORD_RESET',
      module: 'Security',
      details: `Reset password for ${updated[0].username} (${updated[0].role})`,
    });

    res.json({ message: `Password updated for ${updated[0].fullName}.` });
  } catch (error) {
    console.error('Admin reset password error:', error);
    res.status(500).json({ error: 'Failed to reset user password.' });
  }
});

router.patch('/security/users/:id/status', requireAuth, requireRole('admin'), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params['id']);
    const { isActive } = req.body ?? {};
    if (!Number.isFinite(id) || typeof isActive !== 'boolean') {
      res.status(400).json({ error: 'Invalid user ID or active flag.' });
      return;
    }
    const updated = await db.update(users).set({ isActive }).where(eq(users.id, id)).returning();
    if (!updated.length) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }

    await logActivity({
      userId: req.authUser!.id,
      actorName: req.authUser!.fullName,
      actorRole: req.authUser!.role,
      action: isActive ? 'ACTIVATE_USER' : 'DEACTIVATE_USER',
      module: 'Security',
      details: `${isActive ? 'Activated' : 'Deactivated'} account ${updated[0].username}`,
    });

    res.json({ message: 'User status updated.' });
  } catch (error) {
    console.error('User status error:', error);
    res.status(500).json({ error: 'Failed to update user status.' });
  }
});

router.get('/security/activity-logs', requireAuth, requireRole('admin'), async (_req, res) => {
  try {
    const logs = await db.select().from(activityLogs).orderBy(desc(activityLogs.id)).limit(150);
    res.json({ logs });
  } catch (error) {
    console.error('Activity logs error:', error);
    res.status(500).json({ error: 'Failed to load activity logs.' });
  }
});

export default router;
