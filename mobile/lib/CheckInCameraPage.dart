// File: mobile/lib/CheckInCameraPage.dart
// (เวอร์ชันอัปเดต: +Max Brightness +White Overlay)
import 'dart:async';
import 'dart:io';
import 'dart:typed_data';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:camera/camera.dart';
import 'package:google_mlkit_face_detection/google_mlkit_face_detection.dart';
import 'package:screen_brightness/screen_brightness.dart'; // ⭐️⭐️ [NEW] Import ⭐️⭐️

enum LivenessStep { searching, blinkDetected, completed }

class CheckInCameraPage extends StatefulWidget {
  const CheckInCameraPage({super.key});
  @override
  State<CheckInCameraPage> createState() => _CheckInCameraPageState();
}

class _CheckInCameraPageState extends State<CheckInCameraPage> {
  LivenessStep _currentStep = LivenessStep.searching;
  String _statusText = 'Please position your face and BLINK';
  bool _isProcessing = false;
  bool _isCapturing = false;
  CameraController? _cameraController;
  FaceDetector? _faceDetector;
  bool _isCameraInitialized = false;
  Timer? _statusResetTimer;
  bool _isBlinking = false;

  // ⬇️ ⭐️⭐️ [NEW] ตัวแปรเก็บค่าความสว่างเดิม ⭐️⭐️ ⬇️
  double _originalBrightness = 0.5; // (ค่า default)
  // ⬆️ ⭐️⭐️ [NEW] ⭐️⭐️ ⬆️

  @override
  void initState() {
    super.initState();
    
    // ⬇️ ⭐️⭐️ [NEW] สั่งเพิ่มความสว่างทันที ⭐️⭐️ ⬇️
    _setMaxBrightness();
    // ⬆️ ⭐️⭐️ [NEW] ⭐️⭐️ ⬆️

    WidgetsBinding.instance.addPostFrameCallback((_) {
      _initializeCameraAndAI();
    });
  }

  @override
  void dispose() {
    // ⬇️ ⭐️⭐️ [NEW] คืนค่าความสว่างเดิมเมื่อออกจากหน้า ⭐️⭐️ ⬇️
    ScreenBrightness().setScreenBrightness(_originalBrightness);
    // ⬆️ ⭐️⭐️ [NEW] ⭐️⭐️ ⬆️

    _statusResetTimer?.cancel();
    final controller = _cameraController;
    if (controller != null) {
      if (controller.value.isStreamingImages) {
        controller.stopImageStream().catchError((e) {
          print("Error stopping image stream: $e");
        });
      }
      controller.dispose().catchError((e) {
        print("Error disposing camera: $e");
      });
    }
    _faceDetector?.close();
    _cameraController = null;
    super.dispose();
  }

  // ⬇️ ⭐️⭐️ [NEW] ฟังก์ชันสำหรับตั้งค่าความสว่าง ⭐️⭐️ ⬇️
  Future<void> _setMaxBrightness() async {
    try {
      // 1. เก็บค่าความสว่างเดิมไว้
      _originalBrightness = await ScreenBrightness().current;
      // 2. ตั้งค่าความสว่างเป็น 100%
      await ScreenBrightness().setScreenBrightness(1.0);
    } catch (e) {
      print("Failed to set screen brightness: $e");
    }
  }
  // ⬆️ ⭐️⭐️ [NEW] ⭐️⭐️ ⬆️

  Future<void> _initializeCameraAndAI() async {
    if (!mounted) return;
    try {
      _faceDetector = FaceDetector(
        options: FaceDetectorOptions(
          performanceMode: FaceDetectorMode.fast,
          enableTracking: true,
          minFaceSize: 0.3,
          enableClassification: true, // ⭐️ ต้องเป็น true สำหรับ Blink
          enableLandmarks: false,
          enableContours: false,
        ),
      );

      final cameras = await availableCameras();
      if (!mounted) return;
      if (cameras.isEmpty) {
        setState(() => _statusText = 'Error: No cameras available.');
        return;
      }
      final frontCamera = cameras.firstWhere(
        (cam) => cam.lensDirection == CameraLensDirection.front,
        orElse: () => cameras.first,
      );
      _cameraController = CameraController(
        frontCamera,
        ResolutionPreset.medium,
        enableAudio: false,
        imageFormatGroup: Platform.isAndroid
            ? ImageFormatGroup.nv21
            : ImageFormatGroup.bgra8888,
      );
      _cameraController!.addListener(() {
        if (mounted && _cameraController!.value.hasError) {
          print('Camera Error: ${_cameraController!.value.errorDescription}');
          if (!_isCapturing) {
            setState(() => _statusText = 'Camera error: ${_cameraController!.value.errorDescription}');
          }
        }
      });
      await _cameraController!.initialize();
      if (!mounted) {
        await _cameraController?.dispose();
        _cameraController = null;
        return;
      }
      setState(() { _isCameraInitialized = true; });
      await _cameraController!.startImageStream(_processImageStream);
    } catch (e) {
      if (mounted) {
        setState(() { _statusText = 'Error initializing camera/AI: ${e.toString()}'; _isCameraInitialized = false; });
      }
      print("Initialization Error: $e");
      await _cameraController?.dispose();
      _faceDetector?.close();
      _cameraController = null;
      _faceDetector = null;
    }
  }

  void _processImageStream(CameraImage image) {
    if (_isProcessing || _isCapturing || _faceDetector == null || !_isCameraInitialized || !mounted || _cameraController == null || !_cameraController!.value.isInitialized || !_cameraController!.value.isStreamingImages) {
      return;
    }
    _isProcessing = true;
    final camera = _cameraController!.description;
    final sensorOrientation = camera.sensorOrientation;
    InputImageRotation imageRotation;
    final orientations = {
      DeviceOrientation.portraitUp: 0,
      DeviceOrientation.landscapeLeft: 90,
      DeviceOrientation.portraitDown: 180,
      DeviceOrientation.landscapeRight: 270,
    };
    var rotationCompensation = orientations[DeviceOrientation.portraitUp] ?? 0;
    if (camera.lensDirection == CameraLensDirection.front) {
      rotationCompensation = (sensorOrientation + rotationCompensation) % 360;
    } else {
      rotationCompensation = (sensorOrientation - rotationCompensation + 360) % 360;
    }
    imageRotation = InputImageRotationValue.fromRawValue(rotationCompensation) ?? InputImageRotation.rotation0deg;
    if (image.planes.isEmpty || image.planes[0].bytes.isEmpty) {
      _isProcessing = false;
      return;
    }
    final InputImage inputImage = InputImage.fromBytes(
      bytes: _concatenatePlanes(image.planes),
      metadata: InputImageMetadata(
        size: Size(image.width.toDouble(), image.height.toDouble()),
        rotation: imageRotation,
        format: InputImageFormatValue.fromRawValue(image.format.raw) ?? (Platform.isAndroid ? InputImageFormat.nv21 : InputImageFormat.bgra8888),
        bytesPerRow: image.planes[0].bytesPerRow,
      ),
    );
    _faceDetector!.processImage(inputImage).then((faces) {
      if (mounted) _handleLivenessDetection(faces);
    }).catchError((error) {
      print("Face Detection Error: $error");
    }).whenComplete(() {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) _isProcessing = false;
      });
    });
  }

  Uint8List _concatenatePlanes(List<Plane> planes) {
    if (planes.length == 1) return planes[0].bytes;
    final WriteBuffer allBytes = WriteBuffer();
    for (Plane plane in planes) { allBytes.putUint8List(plane.bytes); }
    return allBytes.done().buffer.asUint8List();
  }

  void _handleLivenessDetection(List<Face> faces) {
    // (Logic การกะพริบตา เหมือนเดิม)
    if (!mounted || _isCapturing || _currentStep == LivenessStep.completed) return;
    _statusResetTimer?.cancel();
    if (faces.isEmpty) {
      setState(() => _statusText = 'No face detected. Look at camera.');
      _resetStatusAfterDelay();
      return;
    }
    if (faces.length > 1) {
      setState(() => _statusText = 'Multiple faces detected. Only you.');
      _resetStatusAfterDelay();
      return;
    }
    final Face face = faces.first;
    final double? leftEyeOpenProb = face.leftEyeOpenProbability;
    final double? rightEyeOpenProb = face.rightEyeOpenProbability;
    if (leftEyeOpenProb != null && rightEyeOpenProb != null) {
      if (leftEyeOpenProb < 0.2 && rightEyeOpenProb < 0.2) {
        _isBlinking = true;
        if (mounted) setState(() => _statusText = 'Blink detected!');
      }
      if (_isBlinking && leftEyeOpenProb > 0.8 && rightEyeOpenProb > 0.8) {
        if (mounted) {
          setState(() {
            _statusText = '✅ Liveness confirmed! Capturing...';
            _currentStep = LivenessStep.completed;
          });
        }
        _captureAndReturnFace();
      }
    } else {
        if (mounted && !_isBlinking) setState(() => _statusText = 'Please blink at the camera');
    }
  }

  void _resetStatusAfterDelay() {
    _statusResetTimer?.cancel();
    _statusResetTimer = Timer(const Duration(seconds: 3), () {
      if (mounted && _currentStep != LivenessStep.completed && !_isCapturing && !_isProcessing) {
        setState(() {
          _statusText = 'Please position your face and BLINK';
          _isBlinking = false;
        });
      }
    });
  }

  Future<void> _captureAndReturnFace() async {
    // (Logic การถ่ายรูปและ pop กลับไป เหมือนเดิม)
    if (_cameraController == null || !_cameraController!.value.isInitialized || !mounted || _isCapturing) {
      return;
    }
    setState(() => _isCapturing = true);
    try {
      if (_cameraController!.value.isStreamingImages) {
        await _cameraController!.stopImageStream();
      }
    } catch (e) {
      print("Error stopping stream: $e");
      if (mounted) {
        setState(() { _statusText = 'Error preparing camera. Please retry.'; _isCapturing = false; _currentStep = LivenessStep.searching; });
      }
      return;
    }
    if (!mounted) return;
    try {
      final XFile photo = await _cameraController!.takePicture();
      if (!mounted) return;
      Navigator.pop(context, photo);
    } catch (e) {
      if (mounted) {
        setState(() {
          _statusText = '❌ Error capturing: ${e.toString()}. Please try again.';
          _isCapturing = false;
          _currentStep = LivenessStep.searching;
        });
        if (_cameraController != null && _cameraController!.value.isInitialized && !(_cameraController!.value.isStreamingImages)) {
          _cameraController!.startImageStream(_processImageStream);
        }
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    // (Logic สีขอบ เหมือนเดิม)
    Color borderColor = Colors.grey;
    if (_isCapturing) {
      borderColor = Colors.blue;
    } else if (_isBlinking) {
      borderColor = Colors.yellow;
    } else if (_currentStep == LivenessStep.searching) {
      borderColor = Colors.green;
    }

    return Scaffold(
      appBar: AppBar(title: const Text('Liveness Check (Blink)')),
      body: Builder(builder: (context) {
        if (!_isCameraInitialized || _cameraController == null || !_cameraController!.value.isInitialized) {
          return Center( child: Padding( padding: const EdgeInsets.all(16.0), child: Text( _statusText.startsWith('Error') ? _statusText : 'Initializing Camera...', style: TextStyle(color: _statusText.startsWith('Error') ? Colors.red : Colors.black, fontSize: 16), textAlign: TextAlign.center, ) ) );
        }
        
        return LayoutBuilder(
          builder: (context, constraints) {
            final previewSize = _cameraController!.value.previewSize;
            final bool isFrontCamera = _cameraController!.description.lensDirection == CameraLensDirection.front;

            // ⬇️ ⭐️⭐️ [MODIFIED] คำนวณขนาดวงรี ⭐️⭐️ ⬇️
            final double ovalWidth = constraints.maxWidth * 0.7;
            final double ovalHeight = constraints.maxHeight * 0.6;
            // ⬆️ ⭐️⭐️ [MODIFIED] ⭐️⭐️ ⬆️

            return Stack(
              alignment: Alignment.center,
              children: [
                // 1. CameraPreview (เหมือนเดิม)
                SizedBox(
                  width: constraints.maxWidth,
                  height: constraints.maxHeight,
                  child: FittedBox(
                    fit: BoxFit.cover,
                    child: SizedBox(
                      width: previewSize?.height ?? constraints.maxWidth,
                      height: previewSize?.width ?? constraints.maxHeight,
                      child: Transform(
                        alignment: Alignment.center,
                        transform: Matrix4.identity()..scale(isFrontCamera ? -1.0 : 1.0, 1.0),
                        child: CameraPreview(_cameraController!)
                      ),
                    ),
                  ),
                ),

                // ⬇️ ⭐️⭐️ [NEW] ส่วน Overlay สีขาว (Donut Hole) ⭐️⭐️ ⬇️
                OvalOverlay(
                  overlayColor: Colors.white.withOpacity(0.85), // ⭐️ สีขาว
                  ovalWidth: ovalWidth,
                  ovalHeight: ovalHeight,
                ),
                // ⬆️ ⭐️⭐️ [NEW] ⭐️⭐️ ⬆️

                // 2. Status Text (เหมือนเดิม)
                Positioned(
                  bottom: 50, left: 20, right: 20,
                  child: Container(
                    padding: const EdgeInsets.symmetric(vertical: 10, horizontal: 20),
                    decoration: BoxDecoration( color: Colors.black.withOpacity(0.7), borderRadius: BorderRadius.circular(20), ),
                    child: Text( _statusText, style: const TextStyle(color: Colors.white, fontSize: 16), textAlign: TextAlign.center, ),
                  ),
                ),

                // 3. Oval Border (เหมือนเดิม, แต่วางทับ Overlay สีขาว)
                Center(
                  child: Container(
                    decoration: BoxDecoration(
                      border: Border.all( color: borderColor, width: 4.0, ),
                      // ⭐️⭐️ [MODIFIED] ใช้ค่าที่คำนวณไว้ ⭐️⭐️
                      borderRadius: BorderRadius.all(Radius.elliptical(ovalWidth / 2, ovalHeight / 2)),
                    ),
                    width: ovalWidth,  // ⭐️⭐️ [MODIFIED]
                    height: ovalHeight, // ⭐️⭐️ [MODIFIED]
                  ),
                ),
                
                // 4. Loading (เหมือนเดิม)
                if (_isCapturing)
                  Positioned.fill(
                    child: Container(
                      color: Colors.black.withOpacity(0.6),
                      child: const Center(child: CircularProgressIndicator())
                    )
                  ),
              ],
            );
          }
        );
      }),
    );
  }
}


// ⬇️ ⭐️⭐️ [NEW] Helper Widget สำหรับสร้าง Overlay สีขาว (เหมือนกับของ Register) ⭐️⭐️ ⬇️
class OvalOverlay extends StatelessWidget {
  final Color overlayColor;
  final double ovalWidth;
  final double ovalHeight;

  const OvalOverlay({
    super.key,
    this.overlayColor = Colors.white,
    required this.ovalWidth,
    required this.ovalHeight,
  });

  @override
  Widget build(BuildContext context) {
    return ClipPath(
      // ⭐️ ใช้ CustomClipper เพื่อ "เจาะรู"
      clipper: InvertedOvalClipper(ovalWidth: ovalWidth, ovalHeight: ovalHeight),
      child: Container(
        color: overlayColor, // ⭐️ สีของ Overlay ที่คลุมจอ
      ),
    );
  }
}

// ⬇️ ⭐️⭐️ [NEW] CustomClipper สำหรับ "เจาะรู" ⭐️⭐️ ⬇️
class InvertedOvalClipper extends CustomClipper<Path> {
  final double ovalWidth;
  final double ovalHeight;

  InvertedOvalClipper({required this.ovalWidth, required this.ovalHeight});

  @override
  Path getClip(Size size) {
    // สร้าง Rect สำหรับหน้าจอทั้งหมด
    final rect = Rect.fromLTWH(0.0, 0.0, size.width, size.height);
    
    // สร้าง Rect สำหรับวงรีตรงกลาง
    final ovalRect = Rect.fromCenter(
      center: Offset(size.width / 2, size.height / 2), // กึ่งกลางจอ
      width: ovalWidth,
      height: ovalHeight,
    );

    // ⭐️ นี่คือส่วนสำคัญ
    final path = Path()
      ..addRect(rect) // 1. เพิ่มรูปสี่เหลี่ยม (เต็มจอ)
      ..addOval(ovalRect) // 2. เพิ่มรูปวงรี (ตรงกลาง)
      ..fillType = PathFillType.evenOdd; // 3. ⭐️ ตั้งค่า fillType ให้เจาะรู
    
    return path;
  }

  @override
  bool shouldReclip(CustomClipper<Path> oldClipper) => true;
}
// ⬆️ ⭐️⭐️ [NEW] สิ้นสุด Helper Widgets ⭐️⭐️ ⬆️