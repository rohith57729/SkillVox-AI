import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/theme/app_theme.dart';
import '../../providers/auth_provider.dart';
import '../../widgets/common_widgets.dart';
import '../settings/settings_screen.dart';

class ProfileScreen extends StatefulWidget {
  const ProfileScreen({super.key});

  @override
  State<ProfileScreen> createState() => _ProfileScreenState();
}

class _ProfileScreenState extends State<ProfileScreen> {
  final _nameCtrl = TextEditingController();
  final _eduCtrl = TextEditingController();
  final _goalCtrl = TextEditingController();
  String _skillLevel = 'beginner';
  String? _photoUrl;
  bool _saving = false;
  bool _uploadingPhoto = false;
  bool _hydrated = false;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final auth = context.read<AppAuthProvider>();
    final profile = auth.profile;
    if (!_hydrated && profile != null) {
      _nameCtrl.text = profile.name;
      _eduCtrl.text = profile.education;
      _goalCtrl.text = profile.careerGoal;
      _skillLevel = profile.skillLevel;
      _photoUrl = profile.photoUrl;
      _hydrated = true;
    } else if (!_hydrated && auth.user != null && _nameCtrl.text.isEmpty) {
      _nameCtrl.text = auth.user!.displayName ?? '';
    }
  }

  @override
  void dispose() {
    _nameCtrl.dispose();
    _eduCtrl.dispose();
    _goalCtrl.dispose();
    super.dispose();
  }

  Future<void> _uploadPhoto() async {
    final auth = context.read<AppAuthProvider>();
    if (auth.user == null) return;
    final picked = await FilePicker.pickFile(type: FileType.image);
    if (picked == null || picked.path == null) return;

    setState(() => _uploadingPhoto = true);
    try {
      final url = await auth.firebaseService.uploadProfilePhoto(
        uid: auth.user!.uid,
        filePath: picked.path!,
      );
      await auth.firebaseService.updateUserProfile(
        auth.user!.uid,
        name: _nameCtrl.text.trim(),
        education: _eduCtrl.text.trim(),
        careerGoal: _goalCtrl.text.trim(),
        skillLevel: _skillLevel,
        photoUrl: url,
      );
      if (!mounted) return;
      setState(() => _photoUrl = url);
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
            content: Text('Profile photo uploaded to Firebase Storage.')),
      );
    } catch (err) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
            content: Text(
                'Photo upload failed: ${err.toString().replaceFirst('Exception: ', '')}')),
      );
    } finally {
      if (mounted) setState(() => _uploadingPhoto = false);
    }
  }

  Future<void> _save() async {
    final auth = context.read<AppAuthProvider>();
    if (auth.user == null) return;
    if (_nameCtrl.text.trim().length < 2) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Name must be at least 2 characters.')),
      );
      return;
    }
    setState(() => _saving = true);
    try {
      await auth.firebaseService.updateUserProfile(
        auth.user!.uid,
        name: _nameCtrl.text.trim(),
        education: _eduCtrl.text.trim(),
        careerGoal: _goalCtrl.text.trim(),
        skillLevel: _skillLevel,
        photoUrl: _photoUrl,
      );
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Profile saved and synced to Firebase.')),
      );
    } catch (err) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
            content: Text(
                'Save failed: ${err.toString().replaceFirst('Exception: ', '')}')),
      );
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  Future<void> _sendPasswordReset() async {
    final auth = context.read<AppAuthProvider>();
    final email = auth.user?.email;
    if (email == null || email.isEmpty) return;
    try {
      await auth.firebaseService.sendPasswordReset(email);
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Password reset email sent to $email.')),
      );
    } catch (err) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(err.toString().replaceFirst('Exception: ', ''))),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AppAuthProvider>();
    final email = auth.user?.email ?? '';
    final avatarChar = (_nameCtrl.text.isNotEmpty
            ? _nameCtrl.text
            : (email.isNotEmpty ? email : 'U'))
        .characters
        .first
        .toUpperCase();

    return Scaffold(
      appBar: AppBar(
        title: const Text('User Profile'),
        actions: [
          IconButton(
            icon: const Icon(Icons.settings_outlined),
            onPressed: () {
              Navigator.of(context)
                  .push(smoothFadeSlideRoute(const SettingsScreen()));
            },
          ),
        ],
      ),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          const Text(
            'Manage your profile details, career goal, and Firebase-synced preferences.',
            style: TextStyle(fontSize: 13, color: AppColors.textMuted),
          ),
          const SizedBox(height: 12),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Row(
                    children: [
                      CircleAvatar(
                        radius: 32,
                        backgroundColor: AppColors.primaryNavy,
                        backgroundImage:
                            (_photoUrl != null && _photoUrl!.isNotEmpty)
                                ? NetworkImage(_photoUrl!)
                                : null,
                        child: (_photoUrl == null || _photoUrl!.isEmpty)
                            ? Text(
                                avatarChar,
                                style: const TextStyle(
                                    fontSize: 24, color: Colors.white),
                              )
                            : null,
                      ),
                      const SizedBox(width: 14),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            OutlinedButton.icon(
                              onPressed: _uploadingPhoto ? null : _uploadPhoto,
                              icon: _uploadingPhoto
                                  ? const SizedBox(
                                      width: 16,
                                      height: 16,
                                      child: CircularProgressIndicator(
                                          strokeWidth: 2),
                                    )
                                  : const Icon(Icons.upload, size: 18),
                              label: Text(_uploadingPhoto
                                  ? 'Uploading...'
                                  : 'Upload Profile Photo'),
                            ),
                            const Text(
                              'Stored in Firebase Storage',
                              style: TextStyle(
                                  fontSize: 11.5, color: AppColors.textMuted),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 16),
                  TextFormField(
                    enabled: false,
                    initialValue: email,
                    decoration: const InputDecoration(
                        labelText: 'Email (Firebase Auth)'),
                  ),
                  const SizedBox(height: 12),
                  TextField(
                    controller: _nameCtrl,
                    decoration: const InputDecoration(labelText: 'Full Name'),
                  ),
                  const SizedBox(height: 12),
                  TextField(
                    controller: _eduCtrl,
                    decoration: const InputDecoration(labelText: 'Education'),
                  ),
                  const SizedBox(height: 12),
                  TextField(
                    controller: _goalCtrl,
                    decoration: const InputDecoration(labelText: 'Career Goal'),
                  ),
                  const SizedBox(height: 12),
                  DropdownButtonFormField<String>(
                    initialValue: _skillLevel,
                    decoration: const InputDecoration(
                        labelText: 'Communication Skill Level'),
                    items: const [
                      DropdownMenuItem(
                          value: 'beginner', child: Text('Beginner')),
                      DropdownMenuItem(
                          value: 'intermediate', child: Text('Intermediate')),
                      DropdownMenuItem(
                          value: 'advanced', child: Text('Advanced')),
                    ],
                    onChanged: (v) =>
                        setState(() => _skillLevel = v ?? 'beginner'),
                  ),
                  const SizedBox(height: 14),
                  Align(
                    alignment: Alignment.centerLeft,
                    child: TextButton(
                      onPressed: _sendPasswordReset,
                      child: const Text('Send Password Reset Email'),
                    ),
                  ),
                  const SizedBox(height: 6),
                  ElevatedButton.icon(
                    onPressed: _saving ? null : _save,
                    icon: const Icon(Icons.save_outlined, size: 18),
                    label: Text(_saving ? 'Saving...' : 'Save Profile'),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}
