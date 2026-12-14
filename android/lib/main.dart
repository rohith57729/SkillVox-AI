import 'package:firebase_core/firebase_core.dart';
import 'package:flutter/material.dart';

import 'app.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  // On Android, Firebase.initializeApp() reads android/app/google-services.json.
  // Once you run `flutterfire configure`, you can pass `options: DefaultFirebaseOptions.currentPlatform`.
  await Firebase.initializeApp();
  runApp(const CommSkillApp());
}
