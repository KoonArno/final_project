// File: mobile/lib/RegisterFacePage.dart
// (เวอร์ชันอัปเดต: +Averaging +Max Brightness +White Overlay)

import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'dart:typed_data'; 
import 'package:flutter/foundation.dart'; 
import 'package:flutter/material.dart';
import 'package:flutter/services.dart'; 
import 'package:http/http.dart' as http;
import 'package:mobile/main.dart'; 
import 'package:camera/camera.dart';
import 'package:google_mlkit_face_detection/google_mlkit_face_detection.dart';
import 'package:screen_brightness/screen_brightness.dart'; // ⭐️⭐️ [NEW] Import ⭐️⭐️

// (Enum เหมือนเดิม)
enum LivenessStep { lookStraight, turnLeft, turnRight, completed }

class RegisterFacePage extends StatefulWidget {
  final String token;
  final String fullName;
  final VoidCallback onRegistrationSuccess;

  const RegisterFacePage({
    super.key,
    required this.token,
    required this.fullName,
    required this.onRegistrationSuccess,
  });

  @override
  State<RegisterFacePage> createState() => _RegisterFacePageState();
}

class _RegisterFacePageState extends State<RegisterFacePage> {
  // (State variables เหมือนเดิม)
  LivenessStep _currentStep = LivenessStep.lookStraight;
  String _statusText = 'Please look straight and hold still';
  bool _isProcessing = false;
  bool _isUploading = false;
  
  bool _isCapturingPhoto = false; 
  final List<XFile> _capturedImages = []; 

  CameraController? _cameraController;
  FaceDetector? _faceDetector;
  bool _isCameraInitialized = false;
  Timer? _statusResetTimer;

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
          print("Error stopping image stream during dispose: $e");
        });
      }
      controller.dispose().catchError((e) {
        print("Error disposing camera controller: $e");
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
      // อาจจะล้มเหลวถ้า user ไม่ได้ให้สิทธิ์ (ในบาง OS) แต่ไม่เป็นไร
    }
  }
  // ⬆️ ⭐️⭐️ [NEW] ⭐️⭐️ ⬆️

  Future<void> _initializeCameraAndAI() async {
    // ... (ส่วนนี้เหมือนเดิมทุกประการ) ...
    if (!mounted) return;
    try {
      _faceDetector = FaceDetector(
        options: FaceDetectorOptions(
          performanceMode: FaceDetectorMode.fast,
          enableTracking: true,
          minFaceSize: 0.3,
          enableClassification: false,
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
          print(
            'Camera Controller Error: ${_cameraController!.value.errorDescription}',
          );
          if (!_isUploading && !_isCapturingPhoto) {
            setState(
              () => _statusText =
                  'Camera error: ${_cameraController!.value.errorDescription}',
            );
          }
        }
      });
      await _cameraController!.initialize();
      if (!mounted) {
        await _cameraController?.dispose();
        _cameraController = null;
        return;
      }
      setState(() {
        _isCameraInitialized = true;
      });
      await _cameraController!.startImageStream(_processImageStream);
    } catch (e) {
      if (mounted) {
        setState(() {
          _statusText = 'Error initializing camera/AI: ${e.toString()}';
          _isCameraInitialized = false;
        });
      }
      print("Initialization Error: $e");
      await _cameraController?.dispose();
      _faceDetector?.close();
      _cameraController = null;
      _faceDetector = null;
    }
  }

  void _processImageStream(CameraImage image) {
    if (_isProcessing ||
        _isUploading ||
        _isCapturingPhoto || 
        _faceDetector == null ||
        !_isCameraInitialized ||
        !mounted ||
        _cameraController == null ||
        !_cameraController!.value.isInitialized ||
        !_cameraController!.value.isStreamingImages) {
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
      rotationCompensation =
          (sensorOrientation - rotationCompensation + 360) % 360;
    }
    imageRotation =
        InputImageRotationValue.fromRawValue(rotationCompensation) ??
        InputImageRotation.rotation0deg;
    if (image.planes.isEmpty || image.planes[0].bytes.isEmpty) {
      print("Warning: Image stream provided empty plane or bytes.");
      _isProcessing = false; 
      return;
    }
    final InputImage inputImage = InputImage.fromBytes(
      bytes: _concatenatePlanes(image.planes),
      metadata: InputImageMetadata(
        size: Size(image.width.toDouble(), image.height.toDouble()),
        rotation: imageRotation,
        format:
            InputImageFormatValue.fromRawValue(image.format.raw) ??
            (Platform.isAndroid
                ? InputImageFormat.nv21
                : InputImageFormat.bgra8888),
        bytesPerRow: image.planes[0].bytesPerRow,
      ),
    );
     _faceDetector!
        .processImage(inputImage)
        .then((faces) {
          if (mounted) _handleLivenessDetection(faces);
        })
        .catchError((error) {
          print("Face Detection Error: $error");
        })
        .whenComplete(() {
          WidgetsBinding.instance.addPostFrameCallback((_) {
            if (mounted) _isProcessing = false;
          });
        });
  }

  Uint8List _concatenatePlanes(List<Plane> planes) {
    if (planes.length == 1) {
      return planes[0].bytes;
    }
    final WriteBuffer allBytes = WriteBuffer();
    for (Plane plane in planes) {
      allBytes.putUint8List(plane.bytes);
    }
    return allBytes.done().buffer.asUint8List();
  }

  void _handleLivenessDetection(List<Face> faces) {
    if (!mounted || _isUploading || _isCapturingPhoto) return; 
    _statusResetTimer?.cancel();
    if (faces.isEmpty) {
      if (mounted)
        setState(
          () => _statusText =
              'No face detected. Please position your face in the oval.',
        );
      _resetStatusAfterDelay();
      return;
    }
    if (faces.length > 1) {
      if (mounted)
        setState(
          () => _statusText =
              'Multiple faces detected. Please ensure only your face is visible.',
        );
      _resetStatusAfterDelay();
      return;
    }

    final Face face = faces.first;
    final double? headAngleY = face.headEulerAngleY; 

    // (Logic การถ่าย 3 รูป เหมือนเดิม)
    switch (_currentStep) {
      case LivenessStep.lookStraight:
        if (headAngleY != null && headAngleY.abs() < 12) { 
          _capturePhotoForStep(LivenessStep.turnLeft);
        } else {
          if (mounted)
            setState(() => _statusText = 'Look straight at the camera');
        }
        break;
      case LivenessStep.turnLeft:
        if (headAngleY != null && headAngleY > 30) {
          _capturePhotoForStep(LivenessStep.turnRight);
        } else {
          if (mounted)
            setState(() => _statusText = 'Turn your head slowly left');
        }
        break;
      case LivenessStep.turnRight:
        if (headAngleY != null && headAngleY < -30) {
          _capturePhotoForStep(LivenessStep.completed);
        } else {
          if (mounted)
            setState(() => _statusText = 'Turn your head slowly right');
        }
        break;
      case LivenessStep.completed:
        break; 
    }
  }

  void _resetStatusAfterDelay() {
    _statusResetTimer?.cancel();
    _statusResetTimer = Timer(const Duration(seconds: 3), () {
      if (mounted &&
          _currentStep != LivenessStep.completed &&
          !_isUploading &&
          !_isProcessing &&
          !_isCapturingPhoto) { 
        setState(() {
          switch (_currentStep) {
            case LivenessStep.lookStraight:
              _statusText = 'Please look straight and hold still';
              break;
            case LivenessStep.turnLeft:
              _statusText = 'Slowly turn left';
              break;
            case LivenessStep.turnRight:
              _statusText = 'Slowly turn right';
              break;
            case LivenessStep.completed:
              break;
          }
        });
      }
    });
  }

  Future<void> _capturePhotoForStep(LivenessStep nextStep) async {
    // (ฟังก์ชันนี้เหมือนเดิม)
    if (_isCapturingPhoto || _cameraController == null || !_cameraController!.value.isInitialized || !mounted) {
      return;
    }
    setState(() {
      _isCapturingPhoto = true;
      _statusText = "Hold still... (${_capturedImages.length + 1}/3)";
    });
    try {
      if (_cameraController!.value.isStreamingImages) {
        await _cameraController!.stopImageStream();
      }
      final XFile photo = await _cameraController!.takePicture();
      _capturedImages.add(photo); 
      if (!mounted) return;

      if (nextStep == LivenessStep.completed) {
        setState(() {
          _statusText = '✅ Scan complete! Uploading...';
          _currentStep = LivenessStep.completed;
          _isUploading = true; 
        });
        await _uploadFaces(); 
      } else {
        setState(() {
          _currentStep = nextStep;
          if (nextStep == LivenessStep.turnLeft) {
            _statusText = 'Great! Now, slowly turn left';
          } else { // turnRight
            _statusText = 'Excellent! Now, slowly turn right';
          }
        });
        await _cameraController!.startImageStream(_processImageStream);
        setState(() {
          _isCapturingPhoto = false; 
        });
      }
    } catch (e) {
      print("Error during _capturePhotoForStep: $e");
      if (mounted) {
        setState(() {
          _statusText = "Error capturing photo. Please try again.";
          _isCapturingPhoto = false;
          _isUploading = false;
          _currentStep = LivenessStep.lookStraight; 
          _capturedImages.clear(); 
        });
        if (_cameraController != null && _cameraController!.value.isInitialized && !_cameraController!.value.isStreamingImages) {
          await _cameraController!.startImageStream(_processImageStream);
        }
      }
    }
  }

  Future<void> _uploadFaces() async {
    // (ฟังก์ชันนี้เหมือนเดิม)
    if (!mounted || _capturedImages.length < 3) {
      print("Upload failed: Not enough images or widget unmounted.");
      if (mounted) {
        setState(() {
          _statusText = 'Error: Not enough images captured. Please retry.';
          _isUploading = false;
          _currentStep = LivenessStep.lookStraight;
          _capturedImages.clear();
          if (_cameraController != null && _cameraController!.value.isInitialized && !_cameraController!.value.isStreamingImages) {
            _cameraController!.startImageStream(_processImageStream);
          }
        });
      }
      return;
    }
    try {
      var request = http.MultipartRequest(
        'POST',
        Uri.parse('$apiUrl/register-my-face'),
      );
      request.headers['Authorization'] = 'Bearer ${widget.token}';
      for (var i = 0; i < _capturedImages.length; i++) {
        final photo = _capturedImages[i];
        request.files.add(await http.MultipartFile.fromPath(
          'images', // 'images' field name
          photo.path,
          filename: 'face_reg_${i}.jpg',
        ));
      }
      var streamedResponse = await request.send().timeout(
        const Duration(seconds: 45),
      );
      if (!mounted) return;
      var response = await http.Response.fromStream(streamedResponse);
      if (!mounted) return;
      if (response.statusCode == 200) {
        setState(() => _statusText = '✅ Face registered successfully!');
        await Future.delayed(const Duration(seconds: 1));
        if (mounted) widget.onRegistrationSuccess(); 
      } else {
        String errorMsg = 'Unknown error ${response.statusCode}';
        try {
            final body = jsonDecode(response.body);
            errorMsg = body['error'] ?? body['detail'] ?? 'Failed to upload';
        } catch(e) { /* ignore json parse error */ }
        if (mounted) {
          setState(() {
            _statusText = '❌ Registration failed: $errorMsg. Please try again.';
            _isUploading = false;
            _currentStep = LivenessStep.lookStraight;
            _capturedImages.clear(); 
          });
          if (_cameraController != null && _cameraController!.value.isInitialized && !(_cameraController!.value.isStreamingImages)) {
            await _cameraController!.startImageStream(_processImageStream);
          }
        }
      }
    } on TimeoutException {
      if (mounted) {
        setState(() {
          _statusText = '❌ Registration failed: Upload timed out. Please try again.';
          _isUploading = false;
          _currentStep = LivenessStep.lookStraight;
          _capturedImages.clear(); 
          if (_cameraController != null && _cameraController!.value.isInitialized && !_cameraController!.value.isStreamingImages) {
            _cameraController!.startImageStream(_processImageStream);
          }
        });
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _statusText = '❌ Error during upload: ${e.toString()}. Please try again.';
          _isUploading = false;
          _currentStep = LivenessStep.lookStraight;
          _capturedImages.clear(); 
        });
        if (_cameraController != null && _cameraController!.value.isInitialized && !(_cameraController!.value.isStreamingImages)) {
          await _cameraController!.startImageStream(_processImageStream).catchError((err) {
            print("Error restarting stream after exception: $err");
          });
        }
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    // (ส่วน borderColor เหมือนเดิม)
    Color borderColor = Colors.grey;
    if (_isUploading || _isCapturingPhoto) { 
      borderColor = Colors.blue;
    } else {
      switch (_currentStep) {
        case LivenessStep.lookStraight:
          borderColor = Colors.green;
          break;
        case LivenessStep.turnLeft:
        case LivenessStep.turnRight:
          borderColor = Colors.yellow;
          break;
        case LivenessStep.completed:
          borderColor = Colors.blue;
          break;
      }
    }

    return Scaffold(
      appBar: AppBar(title: const Text('First-time Setup: Face Scan')),
      body: Builder(
        builder: (context) {
          // (ส่วน Loading camera เหมือนเดิม)
          if (!_isCameraInitialized ||
              _cameraController == null ||
              !_cameraController!.value.isInitialized) {
            return Center(
              child: Padding(
                padding: const EdgeInsets.all(16.0),
                child: Text(
                  _statusText.startsWith('Error')
                      ? _statusText
                      : 'Initializing Camera...',
                  style: TextStyle(
                    color: _statusText.startsWith('Error')
                        ? Colors.red
                        : Colors.black,
                    fontSize: 16,
                  ),
                  textAlign: TextAlign.center,
                ),
              ),
            );
          }

          // (ส่วน LayoutBuilder เหมือนเดิม)
          return LayoutBuilder(
            builder: (context, constraints) {
              final previewSize = _cameraController!.value.previewSize;
              final isFrontCamera =
                  _cameraController!.description.lensDirection ==
                  CameraLensDirection.front;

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
                          transform: Matrix4.identity()
                            ..scale(
                              isFrontCamera ? -1.0 : 1.0,
                              1.0,
                            ), 
                          child: CameraPreview(_cameraController!),
                        ),
                      ),
                    ),
                  ),

                  // ⬇️ ⭐️⭐️ [NEW] ส่วน Overlay สีขาว (Donut Hole) ⭐️⭐️ ⬇️
                  // วาง Widget นี้ทับ CameraPreview
                  OvalOverlay(
                    overlayColor: Colors.white.withOpacity(0.85), // ⭐️ สีขาว (ปรับความทึบได้ที่นี่)
                    ovalWidth: ovalWidth,
                    ovalHeight: ovalHeight,
                  ),
                  // ⬆️ ⭐️⭐️ [NEW] ⭐️⭐️ ⬆️

                  // 2. Status Text (เหมือนเดิม)
                  Positioned(
                    bottom: 50,
                    left: 20,
                    right: 20,
                    child: Container(
                      padding: const EdgeInsets.symmetric(
                        vertical: 10,
                        horizontal: 20,
                      ),
                      decoration: BoxDecoration(
                        color: Colors.black.withOpacity(0.7),
                        borderRadius: BorderRadius.circular(20),
                      ),
                      child: Text(
                        _statusText,
                        style: const TextStyle(
                          color: Colors.white,
                          fontSize: 16,
                        ),
                        textAlign: TextAlign.center,
                      ),
                    ),
                  ),

                  // 3. Oval Border (เหมือนเดิม, แต่วางทับ Overlay สีขาว)
                  Center(
                    child: Container(
                      decoration: BoxDecoration(
                        border: Border.all(color: borderColor, width: 4.0),
                        borderRadius: BorderRadius.all(
                          Radius.elliptical(
                            ovalWidth / 2, // ⭐️ ใช้ค่าที่คำนวณไว้
                            ovalHeight / 2, // ⭐️ ใช้ค่าที่คำนวณไว้
                          ),
                        ),
                      ),
                      width: ovalWidth, // ⭐️ ใช้ค่าที่คำนวณไว้
                      height: ovalHeight, // ⭐️ ใช้ค่าที่คำนวณไว้
                    ),
                  ),

                  // 4. Loading indicator (เหมือนเดิม)
                  if (_isUploading || _isCapturingPhoto)
                    Positioned.fill(
                      child: Container(
                        color: Colors.black.withOpacity(0.6),
                        child: const Center(child: CircularProgressIndicator()),
                      ),
                    ),
                ],
              );
            },
          );
        },
      ),
    );
  }
}


// ⬇️ ⭐️⭐️ [NEW] Helper Widget สำหรับสร้าง Overlay สีขาว ⭐️⭐️ ⬇️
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