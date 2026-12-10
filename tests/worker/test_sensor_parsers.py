"""Characterization of the IMU / pressure / wind CSV parsers in the worker
(``process_imu``/``process_pressure``/``process_wind``): the S1 format (ISO
``utc_time`` behind the Pi5's -2460 s clock correction), E1 with a GPS ``utc``
column (``HHMMSS.mmm``), and old E1 with only ``ms`` since boot added to the
filename's start time. These pin the current output, including how malformed
rows are skipped or passed through, so the shared time parsing stays
behaviour-preserving."""

import sys
import types

# Same stub as test_watch_parsing.py: handler.py builds an S3 client at import.
sys.modules['boto3'] = types.SimpleNamespace(client=lambda *a, **k: None)

import handler as h  # noqa: E402

DATE = '2026-05-25'

_E1_IMU_ZERO_EXTRAS = {
    'heading': 0, 'linaccel_x': 0, 'linaccel_y': 0, 'linaccel_z': 0,
    'mag_x': 0, 'mag_y': 0, 'mag_z': 0, 'stability': 0, 'accuracy': 0,
}


# --- IMU ---------------------------------------------------------------------

def test_imu_s1_corrects_clock_and_mounting():
    csv = (
        "utc_time,heel_deg,pitch_deg,heading_deg,accel_x_mps2,accel_y_mps2,accel_z_mps2\n"
        "2026-05-25T12:41:00.100,-80,1,10,0.1,0.2,9.8\n"
        "2026-05-25T12:41:00.600,-70,3,20,0.3,0.4,9.6\n"
        ",1,1,1,1,1,1\n"
        "garbage-ts-xxxxxxxxxxxx,0,0,0,0,0,0\n"
    )
    assert h.process_imu(csv) == [
        {'t': '2026-05-25T12:00:00Z', 'heel': 15.0, 'pitch': 2.0, 'heading': 195.0,
         'accel_x': 0.2, 'accel_y': 0.3, 'accel_z': 9.7},
        # An unparseable S1 timestamp is kept verbatim (first 19 chars), not dropped.
        {'t': 'garbage-ts-xxxxxxxxZ', 'heel': 90.0, 'pitch': 0.0, 'heading': 180.0,
         'accel_x': 0.0, 'accel_y': 0.0, 'accel_z': 0.0},
    ]


def test_imu_e1_utc_averages_per_second():
    csv = (
        "ms,utc,ax,ay,az,gx,gy,gz,heel,pitch,heading,lax,lay,laz,mx,my,mz,stability,accuracy\n"
        "1000,123756.100,0.1,0.2,9.8,1,2,3,10,2,90,0.01,0.02,0.03,20,30,40,3,3\n"
        "1020,123756.900,0.3,0.4,9.6,3,4,5,12,4,92,0.03,0.04,0.05,22,32,42,3,2\n"
        "1040,123757.000,0.5,0.6,9.7,5,6,7,14,6,94,0.05,0.06,0.07,24,34,44,4,3\n"
        "1060,,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1\n"
        "1080,abc,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1\n"
    )
    assert h.process_imu(csv, DATE) == [
        {'t': '2026-05-25T12:37:56Z', 'heel': 11.0, 'pitch': 3.0, 'heading': 91.0,
         'accel_x': 0.2, 'accel_y': 0.3, 'accel_z': 9.7,
         'gyro_x': 2.0, 'gyro_y': 3.0, 'gyro_z': 4.0,
         'linaccel_x': 0.02, 'linaccel_y': 0.03, 'linaccel_z': 0.04,
         'mag_x': 21.0, 'mag_y': 31.0, 'mag_z': 41.0, 'stability': 3, 'accuracy': 2},
        {'t': '2026-05-25T12:37:57Z', 'heel': 14.0, 'pitch': 6.0, 'heading': 94.0,
         'accel_x': 0.5, 'accel_y': 0.6, 'accel_z': 9.7,
         'gyro_x': 5.0, 'gyro_y': 6.0, 'gyro_z': 7.0,
         'linaccel_x': 0.05, 'linaccel_y': 0.06, 'linaccel_z': 0.07,
         'mag_x': 24.0, 'mag_y': 34.0, 'mag_z': 44.0, 'stability': 4, 'accuracy': 3},
    ]


_OLD_E1_IMU = (
    "ms,ax,ay,az,gx,gy,gz,heel,pitch\n"
    "500,0.1,0.2,9.8,1,2,3,10,2\n"
    "1500,0.3,0.4,9.6,3,4,5,12,4\n"
    "1900,0.5,0.6,9.7,5,6,7,14,6\n"
    ",1,1,1,1,1,1,1,1\n"
    "x,1,1,1,1,1,1,1,1\n"
)
_OLD_E1_FIRST = {'heel': 10.0, 'pitch': 2.0, 'accel_x': 0.1, 'accel_y': 0.2, 'accel_z': 9.8,
                 'gyro_x': 1.0, 'gyro_y': 2.0, 'gyro_z': 3.0, **_E1_IMU_ZERO_EXTRAS}
_OLD_E1_SECOND = {'heel': 13.0, 'pitch': 5.0, 'accel_x': 0.4, 'accel_y': 0.5, 'accel_z': 9.65,
                  'gyro_x': 4.0, 'gyro_y': 5.0, 'gyro_z': 6.0, **_E1_IMU_ZERO_EXTRAS}


def test_imu_old_e1_offsets_from_filename_start_and_wraps_midnight():
    # Same calendar date on both sides of the wrap: the date is never advanced.
    assert h.process_imu(_OLD_E1_IMU, DATE, '235959') == [
        {'t': '2026-05-25T00:00:00Z', **_OLD_E1_SECOND},
        {'t': '2026-05-25T23:59:59Z', **_OLD_E1_FIRST},
    ]


def test_imu_old_e1_without_start_time_counts_from_midnight():
    assert h.process_imu(_OLD_E1_IMU, DATE) == [
        {'t': '2026-05-25T00:00:00Z', **_OLD_E1_FIRST},
        {'t': '2026-05-25T00:00:01Z', **_OLD_E1_SECOND},
    ]


# --- pressure ----------------------------------------------------------------

def test_pressure_s1_keeps_every_row_with_clock_correction():
    csv = (
        "utc_time,pressure_hpa,temperature_c,pressure_trend\n"
        "2026-05-25T12:41:00,1013.27,21.44,rising\n"
        "bad,1000,20,\n"
        ",1,1,1\n"
    )
    assert h.process_pressure(csv) == [
        {'t': '2026-05-25T12:00:00Z', 'hpa': 1013.3, 'temp_c': 21.4, 'trend': 'rising'},
        {'t': 'badZ', 'hpa': 1000.0, 'temp_c': 20.0, 'trend': ''},
    ]


def test_pressure_e1_utc_takes_last_sample_per_second():
    csv = (
        "ms,utc,pressure_hpa,temp_c,pres_min,pres_max\n"
        "1000,235959.500,1013.21,21.06,1,2\n"
        "1500,235959.900,1013.34,21.18,1,2\n"
        "2000,000000.100,1013.45,,1,2\n"
        "2500,,1,1,1,1\n"
        "3000,zz,1,1,1,1\n"
    )
    assert h.process_pressure(csv, DATE) == [
        {'t': '2026-05-25T00:00:00Z', 'hpa': 1013.5, 'temp_c': 0.0},
        {'t': '2026-05-25T23:59:59Z', 'hpa': 1013.3, 'temp_c': 21.2},
    ]


def test_pressure_old_e1_wraps_a_full_day_onto_the_same_second():
    csv = (
        "ms,pressure_hpa,temp_c\n"
        "500,1013.21,21.06\n"
        "999,1013.34,21.18\n"
        "86400000,1010,20\n"
    )
    assert h.process_pressure(csv, DATE, '120000') == [
        {'t': '2026-05-25T12:00:00Z', 'hpa': 1010.0, 'temp_c': 20.0},
    ]


# --- wind --------------------------------------------------------------------

def test_wind_s1_corrects_clock_across_midnight_and_flips_heading():
    csv = (
        "utc_time,apparent_wind_speed_knots,apparent_wind_angle_deg,compass_heading_deg\n"
        "2026-05-25T00:10:00,12.34,-45.6,270.25\n"
        "2026-05-25T00:10:01.500,,,\n"
        "nonsense,5,5,5\n"
        ",1,1,1\n"
    )
    assert h.process_wind(csv) == [
        {'t': '2026-05-24T23:29:00Z', 'aws_kn': 12.3, 'awa': -46.0, 'heading': 90.2},
        {'t': '2026-05-24T23:29:01Z', 'aws_kn': 0.0, 'awa': 0.0, 'heading': 180.0},
        {'t': 'nonsenseZ', 'aws_kn': 5.0, 'awa': 5.0, 'heading': 185.0},
    ]


def test_wind_e1_utc_takes_last_sample_per_second():
    csv = (
        "ms,utc,aws_kts,aws_mps,awa_deg,battery\n"
        "1000,091500.200,10.04,5.1,33.4,90\n"
        "1500,091500.800,11.06,5.6,-34.6,90\n"
        "2000,091501.000,9.95,5.0,35.5,90\n"
        "2500,,1,1,1,1\n"
    )
    assert h.process_wind(csv, DATE) == [
        {'t': '2026-05-25T09:15:00Z', 'aws_kn': 11.1, 'awa': -35.0, 'heading': 0},
        {'t': '2026-05-25T09:15:01Z', 'aws_kn': 9.9, 'awa': 36.0, 'heading': 0},
    ]


def test_wind_old_e1_ignores_malformed_start_time_and_nan_ms():
    csv = (
        "ms,aws_kts,aws_mps,awa_deg,battery\n"
        "100,10.04,5.1,33.4,90\n"
        "3700100,11.06,5.6,-34.6,90\n"
        "nan,1,1,1,1\n"
    )
    # '0915' is not HHMMSS, so the offset counts from midnight.
    assert h.process_wind(csv, DATE, '0915') == [
        {'t': '2026-05-25T00:00:00Z', 'aws_kn': 10.0, 'awa': 33.0, 'heading': 0},
        {'t': '2026-05-25T01:01:40Z', 'aws_kn': 11.1, 'awa': -35.0, 'heading': 0},
    ]


def test_empty_inputs():
    assert h.process_imu('') == []
    assert h.process_pressure('a,b\n') == []
    assert h.process_wind('') == []
