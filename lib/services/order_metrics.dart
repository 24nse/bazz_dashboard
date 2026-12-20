import 'package:jaspr_riverpod/jaspr_riverpod.dart';

import 'firebase_service.dart';
import 'operator_session.dart';

enum OrderPeriod {
  today('اليوم'),
  week('آخر 7 أيام'),
  month('آخر 30 يوماً'),
  year('هذا العام');

  const OrderPeriod(this.label);
  final String label;
}

class PeriodSelection extends Notifier<OrderPeriod> {
  @override
  OrderPeriod build() => OrderPeriod.today;

  void select(OrderPeriod period) => state = period;
}

final orderPeriodProvider = NotifierProvider<PeriodSelection, OrderPeriod>(
  PeriodSelection.new,
  dependencies: [operatorProvider],
);

class OrderMetrics {
  final OrderPeriod period;
  final int total;
  final Map<String, int> counts;
  final List<({DateTime start, int count})> trend;
  final DateTime asOf;

  static DateTime _local(String iso) =>
      DateTime.parse(iso).toUtc().add(const Duration(hours: 3));

  OrderMetrics(this.period, Map<String, dynamic> data)
    : total = data['total'] as int,
      counts = (data['counts'] as Map).cast<String, int>(),
      asOf = _local(data['asOf']),
      trend = [
        for (final bucket in data['trend'] as List)
          (start: _local(bucket['start']), count: bucket['count'] as int),
      ] {
    final length = switch (period) {
      OrderPeriod.today => asOf.hour + 1,
      OrderPeriod.week => 7,
      OrderPeriod.month => 30,
      OrderPeriod.year => asOf.month,
    };
    if (data['range'] != period.name ||
        trend.length != length ||
        counts.length != 3 ||
        counts.values.any((count) => count < 0) ||
        total !=
            counts['processing']! + counts['shipped']! + counts['delivered']! ||
        total != trend.fold<int>(0, (sum, bucket) => sum + bucket.count)) {
      throw const FormatException('Inconsistent order metrics');
    }
    // A missing or duplicated zero bucket also invalidates the time axis.
    for (var i = 0; i < length; i++) {
      final expected = switch (period) {
        OrderPeriod.today => DateTime.utc(asOf.year, asOf.month, asOf.day, i),
        OrderPeriod.year => DateTime.utc(asOf.year, i + 1),
        _ => DateTime.utc(asOf.year, asOf.month, asOf.day - length + 1 + i),
      };
      if (trend[i].start != expected || trend[i].count < 0) {
        throw const FormatException('Invalid order bucket');
      }
    }
  }
}

final orderMetricsProvider = FutureProvider.autoDispose<OrderMetrics>(
  (ref) async {
    final period = ref.watch(orderPeriodProvider);
    final store = ref.watch(operatorProvider).storeId;
    final data = await FirebaseService.orderRequest('metrics', store, {
      'range': period.name,
    });
    try {
      return OrderMetrics(period, data);
    } on TypeError {
      throw const FormatException('Missing order metrics');
    }
  },
  dependencies: [operatorProvider, orderPeriodProvider],
  retry: (_, _) => null,
);
